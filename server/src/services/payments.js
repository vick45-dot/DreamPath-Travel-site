const crypto = require('crypto');
const config = require('../config');
const mpesa = require('../lib/mpesa');
const realtime = require('../lib/realtime');
const { pool, withTx } = require('../db/pool');
const { HttpError } = require('../lib/errors');
const { notify, systemMessage } = require('./notify');
const trips = require('./trips');

const MIN_DEPOSIT = 10;
const FAIL_PHONE = '254700000000'; // in simulate mode this number always declines the prompt
const kes = (n) => `KES ${n.toLocaleString('en-KE')}`;

function scheduleSimulation(requestId) {
  const run = () => simulateOutcome(requestId).catch((e) => console.error('simulation failed', e));
  if (config.mpesa.simulateDelayMs > 0) setTimeout(run, config.mpesa.simulateDelayMs).unref();
  else setImmediate(run);
}

async function simulateOutcome(requestId) {
  const r = (await pool.query('SELECT * FROM payment_requests WHERE request_id = $1', [requestId])).rows[0];
  if (!r || r.status !== 'pending') return;
  if (r.kind === 'deposit' && r.phone === FAIL_PHONE) {
    return failRequest(requestId, 'Request cancelled by user');
  }
  const receipt = `SIM${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  return completeRequest(requestId, { receipt, amount: r.amount });
}

/** Ask the customer to pay a deposit through M-Pesa. */
async function startDeposit({ trip, user, amount, phone }) {
  if (trip.status !== 'saving') throw new HttpError(409, 'This trip is no longer collecting deposits');
  const summary = await trips.summarize(pool, trip);
  const me = summary.members.find((m) => m.user_id === user.user_id && trips.ACTIVE.includes(m.status));
  if (!me) throw new HttpError(403, 'Only active members can pay a deposit');
  const remaining = Math.max(me.quota - me.paid, 0);
  if (remaining <= 0) throw new HttpError(409, 'You have already paid your full share');
  if (amount > remaining) throw new HttpError(400, `Your remaining share is ${kes(remaining)}`);
  if (amount < Math.min(MIN_DEPOSIT, remaining)) throw new HttpError(400, `The smallest deposit is ${kes(MIN_DEPOSIT)}`);

  const waiting = await pool.query(
    `SELECT 1 FROM payment_requests WHERE trip_id=$1 AND user_id=$2 AND kind='deposit'
       AND status='pending' AND created_at > now() - interval '2 minutes'`,
    [trip.trip_id, user.user_id]
  );
  if (waiting.rowCount) throw new HttpError(409, 'A payment prompt is already waiting on your phone');

  const reqRow = (await pool.query(
    `INSERT INTO payment_requests (user_id, trip_id, kind, amount, phone)
     VALUES ($1,$2,'deposit',$3,$4) RETURNING *`,
    [user.user_id, trip.trip_id, amount, phone]
  )).rows[0];
  try {
    const { providerRef } = await mpesa.stkPush({
      phone, amount, accountRef: `DP${trip.trip_id}`, description: 'DreamPath trip deposit',
    });
    await pool.query('UPDATE payment_requests SET provider_ref = $1 WHERE request_id = $2', [providerRef, reqRow.request_id]);
    reqRow.provider_ref = providerRef;
  } catch (err) {
    await failRequest(reqRow.request_id, err.message);
    throw new HttpError(502, 'Could not send the M-Pesa prompt. Check the number and try again.');
  }
  if (mpesa.isSimulated()) scheduleSimulation(reqRow.request_id);
  return reqRow;
}

async function failRequest(requestId, reason) {
  await pool.query(
    `UPDATE payment_requests SET status='failed', failure_reason=$2, completed_at=now()
      WHERE request_id=$1 AND status='pending'`,
    [requestId, reason || 'Payment failed']
  );
}

/** Mark a request successful and write exactly one ledger entry for it. Safe to call twice. */
async function completeRequest(requestId, { receipt, amount }) {
  const outcome = await withTx(async (db) => {
    const r = (await db.query('SELECT * FROM payment_requests WHERE request_id=$1 FOR UPDATE', [requestId])).rows[0];
    if (!r || r.status !== 'pending') return null;
    if (amount != null && amount !== r.amount) {
      await db.query(
        `UPDATE payment_requests SET status='failed', failure_reason='Amount mismatch', completed_at=now() WHERE request_id=$1`,
        [requestId]
      );
      return null;
    }
    await db.query(
      `UPDATE payment_requests SET status='success', mpesa_ref=$2, completed_at=now() WHERE request_id=$1`,
      [requestId, receipt]
    );
    const signed = r.kind === 'deposit' ? r.amount : -r.amount;
    const ins = await db.query(
      `INSERT INTO transactions (trip_id, user_id, type, amount, mpesa_ref, note)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (mpesa_ref) DO NOTHING RETURNING txn_id`,
      [r.trip_id, r.user_id, r.kind, signed, receipt, r.kind === 'deposit' ? 'M-Pesa deposit' : 'M-Pesa refund']
    );
    const trip = await trips.getTrip(db, r.trip_id);
    const user = (await db.query('SELECT full_name FROM users WHERE user_id=$1', [r.user_id])).rows[0];
    let committed = false;
    if (ins.rowCount && r.kind === 'deposit' && trip.is_group) {
      const m = (await db.query('SELECT status FROM group_members WHERE group_id=$1 AND user_id=$2', [trip.group_id, r.user_id])).rows[0];
      const paid = (await trips.summarize(db, trip)).members.find((x) => x.user_id === r.user_id);
      if (m && m.status === 'joined' && paid && paid.paid >= trip.deposit_amount) {
        await db.query(`UPDATE group_members SET status='committed' WHERE group_id=$1 AND user_id=$2`, [trip.group_id, r.user_id]);
        await systemMessage(db, trip.group_id, `${user.full_name} paid the commitment deposit and is in.`);
        committed = true;
      }
    }
    await notify(db, {
      userId: r.user_id, tripId: r.trip_id, kind: r.kind,
      body: r.kind === 'deposit'
        ? `Your ${kes(r.amount)} deposit for ${trip.title} was received.`
        : `${kes(r.amount)} was refunded to your M-Pesa for ${trip.title}.`,
      dedupeKey: `${r.kind}:${requestId}`,
    });
    return { tripId: r.trip_id, committed, wrote: ins.rowCount > 0 };
  });
  if (outcome) {
    realtime.toTrip(outcome.tripId, 'ledger');
    realtime.toTrip(outcome.tripId, 'trip');
    realtime.toTrip(outcome.tripId, 'message');
  }
  return outcome;
}

async function handleStkCallback(body) {
  const cb = mpesa.parseStkCallback(body);
  if (!cb) throw new HttpError(400, 'Unrecognised callback');
  const r = (await pool.query('SELECT request_id FROM payment_requests WHERE provider_ref=$1 AND kind=\'deposit\'', [cb.providerRef])).rows[0];
  if (!r) return { ignored: true };
  if (!cb.ok) { await failRequest(r.request_id, cb.reason); return { failed: true }; }
  return completeRequest(r.request_id, { receipt: cb.receipt, amount: cb.amount });
}

async function handleB2cResult(body) {
  const res = mpesa.parseB2cResult(body);
  if (!res) throw new HttpError(400, 'Unrecognised result');
  const r = (await pool.query('SELECT request_id FROM payment_requests WHERE provider_ref=$1 AND kind=\'refund\'', [res.providerRef])).rows[0];
  if (!r) return { ignored: true };
  if (!res.ok) { await failRequest(r.request_id, res.reason); return { failed: true }; }
  return completeRequest(r.request_id, { receipt: res.receipt, amount: res.amount });
}

/**
 * Queue a refund of everything a member still has in a trip. Runs inside the caller's
 * transaction; call dispatchRefunds() with the result after the transaction commits.
 */
async function queueRefund(db, tripId, userId) {
  const bal = await db.query(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE type IN ('deposit','refund')),0)::int AS paid FROM transactions
      WHERE trip_id=$1 AND user_id=$2`,
    [tripId, userId]
  );
  const pending = await db.query(
    `SELECT COALESCE(SUM(amount),0)::int AS reserved FROM payment_requests
      WHERE trip_id=$1 AND user_id=$2 AND kind='refund' AND status='pending'`,
    [tripId, userId]
  );
  const owed = bal.rows[0].paid - pending.rows[0].reserved;
  if (owed <= 0) return null;
  const phoneRow = (await db.query(
    `SELECT COALESCE(
        (SELECT phone FROM payment_requests WHERE trip_id=$1 AND user_id=$2 AND kind='deposit' AND status='success'
          ORDER BY completed_at DESC LIMIT 1),
        (SELECT phone FROM users WHERE user_id=$2)) AS phone`,
    [tripId, userId]
  )).rows[0];
  return (await db.query(
    `INSERT INTO payment_requests (user_id, trip_id, kind, amount, phone) VALUES ($1,$2,'refund',$3,$4) RETURNING *`,
    [userId, tripId, owed, phoneRow.phone]
  )).rows[0];
}

async function dispatchRefunds(rows) {
  for (const r of rows.filter(Boolean)) {
    try {
      const { providerRef } = await mpesa.b2c({ phone: r.phone, amount: r.amount, remarks: 'DreamPath refund' });
      await pool.query('UPDATE payment_requests SET provider_ref=$1 WHERE request_id=$2', [providerRef, r.request_id]);
      if (mpesa.isSimulated()) scheduleSimulation(r.request_id);
    } catch (err) {
      await failRequest(r.request_id, err.message);
    }
  }
}

module.exports = { startDeposit, completeRequest, failRequest, handleStkCallback, handleB2cResult, queueRefund, dispatchRefunds, simulateOutcome, MIN_DEPOSIT, FAIL_PHONE };
