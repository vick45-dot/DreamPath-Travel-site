const { HttpError } = require('../lib/errors');
const { tripTotal, quota: calcQuota, lineTotal } = require('../lib/quota');

const ACTIVE = ['joined', 'committed'];

async function getTrip(db, tripId) {
  const res = await db.query(
    `SELECT t.*, g.group_id, g.admin_id, g.invite_code, g.deposit_amount, g.deposit_deadline
       FROM trips t LEFT JOIN group_accounts g ON g.trip_id = t.trip_id
      WHERE t.trip_id = $1`,
    [tripId]
  );
  const trip = res.rows[0];
  if (!trip) throw new HttpError(404, 'Trip not found');
  trip.is_group = trip.group_id != null;
  trip.manager_id = trip.is_group ? trip.admin_id : trip.owner_id;
  return trip;
}

async function listMembers(db, trip) {
  if (!trip.is_group) {
    const r = await db.query('SELECT user_id, full_name FROM users WHERE user_id = $1', [trip.owner_id]);
    return r.rows.map((u) => ({ ...u, status: 'committed', joined_at: trip.created_at }));
  }
  const r = await db.query(
    `SELECT m.user_id, u.full_name, m.status, m.joined_at
       FROM group_members m JOIN users u ON u.user_id = m.user_id
      WHERE m.group_id = $1 ORDER BY m.joined_at, m.member_id`,
    [trip.group_id]
  );
  return r.rows;
}

const listItems = async (db, tripId) =>
  (await db.query('SELECT * FROM itinerary_items WHERE trip_id = $1 ORDER BY start_at, item_id', [tripId])).rows;

async function paidByUser(db, tripId) {
  const r = await db.query(
    `SELECT user_id, SUM(amount)::int AS paid FROM transactions
      WHERE trip_id = $1 AND type IN ('deposit','refund') AND user_id IS NOT NULL GROUP BY user_id`,
    [tripId]
  );
  return new Map(r.rows.map((x) => [x.user_id, x.paid]));
}

/** Everything the UI needs about money and members for one trip. */
async function summarize(db, trip) {
  // Sequential on purpose: when db is a transaction client, queries must not overlap.
  const members = await listMembers(db, trip);
  const items = await listItems(db, trip.trip_id);
  const paid = await paidByUser(db, trip.trip_id);
  const ledger = await db.query(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE type IN ('deposit','refund')),0)::int AS collected,
            COALESCE(-SUM(amount) FILTER (WHERE type = 'booking_payment'),0)::int AS spent
       FROM transactions WHERE trip_id = $1`,
    [trip.trip_id]
  );
  const active = members.filter((m) => ACTIVE.includes(m.status));
  const n = Math.max(active.length, 1);
  const total = tripTotal(items, n);
  const quota = calcQuota(items, n, trip.buffer_percent);
  const target = quota * n;
  const rows = members.map((m) => {
    const isActive = ACTIVE.includes(m.status);
    const p = paid.get(m.user_id) || 0;
    return {
      user_id: m.user_id,
      full_name: m.full_name,
      status: m.status,
      is_admin: m.user_id === trip.manager_id,
      joined_at: m.joined_at,
      paid: p,
      quota: isActive ? quota : 0,
      progress: isActive && quota > 0 ? Math.min(1, p / quota) : 0,
      deposit_paid: trip.is_group ? p >= trip.deposit_amount : true,
    };
  });
  const activeRows = rows.filter((r) => ACTIVE.includes(r.status));
  const covered = activeRows.reduce((s, r) => s + Math.min(r.paid, quota), 0);
  const { collected, spent } = ledger.rows[0];
  return {
    n,
    items,
    members: rows,
    items_total: total,
    buffer_percent: trip.buffer_percent,
    buffer_amount: Math.max(target - total, 0),
    quota,
    target,
    collected,
    spent,
    balance: collected - spent,
    covered,
    progress: target > 0 ? Math.min(1, covered / target) : 0,
    all_paid: target > 0 && activeRows.every((r) => r.paid >= quota),
    item_lines: items.map((it) => ({ item_id: it.item_id, line_total: lineTotal(it, n) })),
  };
}

/** The viewer's relationship to a trip, or null if they have none. */
async function membership(db, trip, userId) {
  if (!trip.is_group) return trip.owner_id === userId ? { status: 'committed', is_admin: true } : null;
  const r = await db.query('SELECT status FROM group_members WHERE group_id = $1 AND user_id = $2', [trip.group_id, userId]);
  if (!r.rowCount) return null;
  return { status: r.rows[0].status, is_admin: trip.admin_id === userId };
}

/** Load a trip the user can see; a 404 hides trips they do not belong to. */
async function loadForUser(db, tripId, user) {
  const trip = await getTrip(db, tripId).catch((e) => { throw e; });
  const m = await membership(db, trip, user.user_id);
  if (!m) throw new HttpError(404, 'Trip not found');
  return { trip, me: m };
}

const isActiveMember = (me) => me && ACTIVE.includes(me.status);

async function canJoinRoom(db, tripId, userId) {
  const trip = await getTrip(db, tripId);
  return !!(await membership(db, trip, userId));
}

module.exports = { ACTIVE, getTrip, listMembers, listItems, summarize, membership, loadForUser, isActiveMember, canJoinRoom };
