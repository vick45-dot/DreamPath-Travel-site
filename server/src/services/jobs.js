const config = require('../config');
const realtime = require('../lib/realtime');
const { pool, withTx } = require('../db/pool');
const { notify, systemMessage } = require('./notify');
const payments = require('./payments');
const trips = require('./trips');

const kes = (n) => `KES ${n.toLocaleString('en-KE')}`;

/**
 * Member pruning. For each group whose deposit deadline has passed, remove members who have not
 * paid the commitment deposit (the organiser is exempt), queue a full refund of anything they
 * paid, and tell the group the new share. Quotas re-balance automatically because they are
 * always calculated from the current number of active members.
 */
async function pruneExpired() {
  const due = (await pool.query(
    `SELECT g.group_id, g.trip_id FROM group_accounts g JOIN trips t ON t.trip_id = g.trip_id
      WHERE g.deposit_deadline < now() AND t.status = 'saving'
        AND EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.group_id AND m.status = 'joined' AND m.user_id <> g.admin_id)`
  )).rows;
  const summary = [];
  for (const g of due) {
    const out = await withTx(async (db) => {
      await db.query('SELECT 1 FROM group_accounts WHERE group_id=$1 FOR UPDATE', [g.group_id]);
      const trip = await trips.getTrip(db, g.trip_id);
      const victims = (await db.query(
        `SELECT m.user_id, u.full_name FROM group_members m JOIN users u ON u.user_id = m.user_id
          WHERE m.group_id=$1 AND m.status='joined' AND m.user_id <> $2`,
        [g.group_id, trip.admin_id]
      )).rows;
      const refunds = [];
      for (const v of victims) {
        await db.query(`UPDATE group_members SET status='pruned' WHERE group_id=$1 AND user_id=$2`, [g.group_id, v.user_id]);
        refunds.push(await payments.queueRefund(db, g.trip_id, v.user_id));
        await notify(db, {
          userId: v.user_id, tripId: g.trip_id, kind: 'pruned',
          body: `You were removed from ${trip.title} because the deposit was not paid by the deadline. Anything you paid is being refunded.`,
          dedupeKey: `pruned:${g.group_id}:${v.user_id}`,
        });
      }
      if (victims.length) {
        const after = await trips.summarize(db, trip);
        await systemMessage(
          db, g.group_id,
          `${victims.map((v) => v.full_name).join(', ')} ${victims.length === 1 ? 'was' : 'were'} removed after the deposit deadline. The share per person is now ${kes(after.quota)} for ${after.n} ${after.n === 1 ? 'person' : 'people'}.`
        );
        for (const m of after.members.filter((x) => trips.ACTIVE.includes(x.status) && x.user_id !== trip.admin_id)) {
          await notify(db, {
            userId: m.user_id, tripId: g.trip_id, kind: 'rebalanced',
            body: `Your share for ${trip.title} is now ${kes(after.quota)}.`,
            dedupeKey: `rebalanced:${g.group_id}:${m.user_id}:${after.n}`,
          });
        }
      }
      return { tripId: g.trip_id, pruned: victims.map((v) => v.user_id), refunds };
    });
    await payments.dispatchRefunds(out.refunds);
    realtime.toTrip(out.tripId, 'trip');
    realtime.toTrip(out.tripId, 'message');
    summary.push({ tripId: out.tripId, pruned: out.pruned });
  }
  return summary;
}

/** Remind members before the deposit deadline and before departure. Each reminder is sent once. */
async function sendReminders() {
  const deadlines = (await pool.query(
    `SELECT t.trip_id, t.title, g.group_id, g.deposit_amount, g.deposit_deadline, m.user_id
       FROM group_accounts g JOIN trips t ON t.trip_id = g.trip_id JOIN group_members m ON m.group_id = g.group_id
      WHERE t.status='saving' AND m.status='joined'
        AND g.deposit_deadline > now() AND g.deposit_deadline < now() + interval '48 hours'`
  )).rows;
  for (const d of deadlines) {
    const hours = Math.max(1, Math.round((new Date(d.deposit_deadline) - Date.now()) / 3600000));
    await notify(pool, {
      userId: d.user_id, tripId: d.trip_id, kind: 'deadline_reminder',
      body: `Your ${kes(d.deposit_amount)} deposit for ${d.title} is due in about ${hours} hour${hours === 1 ? '' : 's'}.`,
      dedupeKey: `deadline48:${d.group_id}:${d.user_id}`,
    });
  }
  const departures = (await pool.query(
    `SELECT t.trip_id, t.title, t.departure_at, u.user_id FROM trips t
       JOIN (SELECT t2.trip_id, t2.owner_id AS user_id FROM trips t2 WHERE NOT EXISTS (SELECT 1 FROM group_accounts g WHERE g.trip_id = t2.trip_id)
             UNION SELECT g.trip_id, m.user_id FROM group_accounts g JOIN group_members m ON m.group_id=g.group_id WHERE m.status IN ('joined','committed')) u
         ON u.trip_id = t.trip_id
      WHERE t.status IN ('saving','locked') AND t.departure_at > now() AND t.departure_at < now() + interval '7 days'`
  )).rows;
  for (const d of departures) {
    const days = Math.ceil((new Date(d.departure_at) - Date.now()) / 86400000);
    const tag = days <= 1 ? 'depart1' : 'depart7';
    await notify(pool, {
      userId: d.user_id, tripId: d.trip_id, kind: 'departure_reminder',
      body: days <= 1 ? `${d.title} leaves within a day.` : `${d.title} leaves in ${days} days.`,
      dedupeKey: `${tag}:${d.trip_id}:${d.user_id}`,
    });
  }
}

/** Re-queue refunds that failed or were never sent (removed members, cancelled trips). */
async function retryRefunds() {
  const owed = (await pool.query(
    `SELECT DISTINCT x.trip_id, x.user_id FROM transactions x
       JOIN trips t ON t.trip_id = x.trip_id
       LEFT JOIN group_accounts g ON g.trip_id = t.trip_id
       LEFT JOIN group_members m ON m.group_id = g.group_id AND m.user_id = x.user_id
      WHERE x.user_id IS NOT NULL AND (t.status = 'cancelled' OR m.status IN ('pruned','left'))
        AND NOT EXISTS (SELECT 1 FROM payment_requests p WHERE p.trip_id = x.trip_id AND p.user_id = x.user_id
                          AND p.kind = 'refund' AND p.created_at > now() - interval '10 minutes')`
  )).rows;
  const queued = [];
  for (const o of owed) {
    const row = await withTx((db) => payments.queueRefund(db, o.trip_id, o.user_id));
    if (row) queued.push(row);
  }
  await payments.dispatchRefunds(queued);
  return queued.length;
}

async function runJobs() {
  const pruned = await pruneExpired();
  await sendReminders();
  const refundsQueued = await retryRefunds();
  return { pruned, refundsQueued };
}

let timer = null;
function startJobs() {
  if (timer) return;
  timer = setInterval(() => runJobs().catch((e) => console.error('job run failed', e)), config.jobsEveryMs);
  timer.unref();
}

module.exports = { pruneExpired, sendReminders, retryRefunds, runJobs, startJobs };
