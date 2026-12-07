const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');
const { pool, withTx } = require('../db/pool');
const realtime = require('../lib/realtime');
const { HttpError, asyncHandler } = require('../lib/errors');
const { analyseItinerary } = require('../lib/geo');
const { normalizePhone } = require('../lib/phone');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const trips = require('../services/trips');
const payments = require('../services/payments');
const bookings = require('../services/bookings');
const { notify, systemMessage } = require('../services/notify');

const router = express.Router();
router.use(requireAuth);

const kes = (n) => `KES ${n.toLocaleString('en-KE')}`;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const inviteCode = () => Array.from({ length: 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
const idParam = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'Trip not found');
  return id;
};
const intParamLocal = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Item not found');
  return n;
};
const requireManager = (trip, me) => {
  if (!me.is_admin) throw new HttpError(403, trip.is_group ? 'Only the group admin can do this' : 'Only the trip owner can do this');
};
const requireSaving = (trip) => {
  if (trip.status !== 'saving') throw new HttpError(409, 'This trip is locked or cancelled, so it can no longer be changed');
};
const requireActive = (me) => {
  if (!trips.isActiveMember(me)) throw new HttpError(403, 'You are not an active member of this trip');
};

function shapeTrip(trip, summary, me, userId) {
  const mine = summary.members.find((m) => m.user_id === userId) || null;
  const active = trips.isActiveMember(me);
  return {
    trip: {
      trip_id: trip.trip_id, title: trip.title, destination: trip.destination, dest_lat: trip.dest_lat, dest_lng: trip.dest_lng,
      departure_at: trip.departure_at, buffer_percent: trip.buffer_percent, status: trip.status, is_group: trip.is_group,
      manager_id: trip.manager_id,
      group: trip.is_group ? {
        deposit_amount: trip.deposit_amount, deposit_deadline: trip.deposit_deadline,
        invite_code: active ? trip.invite_code : null,
      } : null,
    },
    me: {
      user_id: userId, status: me.status, is_admin: me.is_admin,
      paid: mine ? mine.paid : 0, quota: mine ? mine.quota : 0,
      remaining: mine ? Math.max(mine.quota - mine.paid, 0) : 0,
      progress: mine ? mine.progress : 0, deposit_paid: mine ? mine.deposit_paid : false,
    },
    summary: active ? summary : { n: summary.n, quota: summary.quota, progress: summary.progress, members: [], items: [], item_lines: [] },
  };
}

// ---- list and create ----------------------------------------------------------------------
router.get('/', asyncHandler(async (req, res) => {
  const ids = (await pool.query(
    `SELECT t.trip_id FROM trips t
       LEFT JOIN group_accounts g ON g.trip_id = t.trip_id
       LEFT JOIN group_members m ON m.group_id = g.group_id AND m.user_id = $1
      WHERE (g.group_id IS NULL AND t.owner_id = $1) OR (m.user_id IS NOT NULL AND m.status <> 'left')
      ORDER BY t.departure_at`,
    [req.user.user_id]
  )).rows;
  const out = [];
  for (const { trip_id } of ids) {
    const trip = await trips.getTrip(pool, trip_id);
    const me = await trips.membership(pool, trip, req.user.user_id);
    const s = await trips.summarize(pool, trip);
    const mine = s.members.find((m) => m.user_id === req.user.user_id);
    out.push({
      trip_id, title: trip.title, destination: trip.destination, departure_at: trip.departure_at, status: trip.status,
      is_group: trip.is_group, my_status: me.status, is_admin: me.is_admin,
      members: s.members.filter((m) => trips.ACTIVE.includes(m.status)).length,
      progress: s.progress, quota: s.quota, my_paid: mine ? mine.paid : 0, my_progress: mine ? mine.progress : 0,
    });
  }
  res.json({ trips: out });
}));

const createSchema = z.object({
  title: z.string().trim().min(2, 'Give the trip a name').max(80),
  destination: z.string().trim().min(2, 'Enter a destination').max(80),
  dest_lat: z.number().min(-90).max(90).nullable().optional(),
  dest_lng: z.number().min(-180).max(180).nullable().optional(),
  departure_at: z.coerce.date().refine((d) => d.getTime() > Date.now(), 'Departure must be in the future'),
  buffer_percent: z.number().int().min(0).max(10).default(0),
  group: z.object({
    deposit_amount: z.number().int().min(0).max(1000000),
    deposit_deadline: z.coerce.date(),
  }).optional(),
}).superRefine((v, ctx) => {
  if (v.group) {
    if (v.group.deposit_deadline.getTime() <= Date.now()) ctx.addIssue({ code: 'custom', path: ['group', 'deposit_deadline'], message: 'The deadline must be in the future' });
    if (v.group.deposit_deadline.getTime() >= v.departure_at.getTime()) ctx.addIssue({ code: 'custom', path: ['group', 'deposit_deadline'], message: 'The deadline must be before departure' });
  }
});

router.post('/', validate(createSchema), asyncHandler(async (req, res) => {
  const d = req.body;
  const tripId = await withTx(async (db) => {
    const t = (await db.query(
      `INSERT INTO trips (owner_id, title, destination, dest_lat, dest_lng, departure_at, buffer_percent)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING trip_id`,
      [req.user.user_id, d.title, d.destination, d.dest_lat ?? null, d.dest_lng ?? null, d.departure_at, d.buffer_percent]
    )).rows[0];
    if (d.group) {
      const g = (await db.query(
        `INSERT INTO group_accounts (trip_id, admin_id, invite_code, deposit_amount, deposit_deadline)
         VALUES ($1,$2,$3,$4,$5) RETURNING group_id`,
        [t.trip_id, req.user.user_id, inviteCode(), d.group.deposit_amount, d.group.deposit_deadline]
      )).rows[0];
      await db.query(`INSERT INTO group_members (group_id, user_id, status) VALUES ($1,$2,'joined')`, [g.group_id, req.user.user_id]);
      await systemMessage(db, g.group_id, `${req.user.full_name} created this trip. Share the invite link to bring people in.`);
    }
    return t.trip_id;
  });
  res.status(201).json({ trip_id: tripId });
}));

// ---- detail, edit, cancel, lock -----------------------------------------------------------
router.get('/:id', asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  const summary = await trips.summarize(pool, trip);
  res.json(shapeTrip(trip, summary, me, req.user.user_id));
}));

const patchSchema = z.object({
  title: z.string().trim().min(2).max(80).optional(),
  departure_at: z.coerce.date().refine((d) => d.getTime() > Date.now(), 'Departure must be in the future').optional(),
  buffer_percent: z.number().int().min(0).max(10).optional(),
});

router.patch('/:id', validate(patchSchema), asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireManager(trip, me); requireSaving(trip);
  const d = req.body;
  await pool.query(
    `UPDATE trips SET title = COALESCE($2, title), departure_at = COALESCE($3, departure_at),
            buffer_percent = COALESCE($4, buffer_percent) WHERE trip_id = $1`,
    [trip.trip_id, d.title ?? null, d.departure_at ?? null, d.buffer_percent ?? null]
  );
  if (d.buffer_percent != null && d.buffer_percent !== trip.buffer_percent) {
    await systemMessage(pool, trip.group_id, `The buffer is now ${d.buffer_percent}%. Everyone's share was recalculated.`);
  }
  realtime.toTrip(trip.trip_id, 'trip'); realtime.toTrip(trip.trip_id, 'message');
  res.json({ ok: true });
}));

router.post('/:id/cancel', asyncHandler(async (req, res) => {
  const tripId = idParam(req);
  const refunds = await withTx(async (db) => {
    await db.query('SELECT 1 FROM trips WHERE trip_id=$1 FOR UPDATE', [tripId]);
    const trip = await trips.getTrip(db, tripId);
    const me = await trips.membership(db, trip, req.user.user_id);
    if (!me) throw new HttpError(404, 'Trip not found');
    requireManager(trip, me); requireSaving(trip);
    await db.query(`UPDATE trips SET status='cancelled' WHERE trip_id=$1`, [tripId]);
    const members = await trips.listMembers(db, trip);
    const rows = [];
    for (const m of members) {
      rows.push(await payments.queueRefund(db, tripId, m.user_id));
      await notify(db, { userId: m.user_id, tripId, kind: 'cancelled', body: `${trip.title} was cancelled. Any money you paid is being refunded in full.`, dedupeKey: `cancelled:${tripId}:${m.user_id}` });
    }
    await systemMessage(db, trip.group_id, `${req.user.full_name} cancelled the trip. Everyone is being refunded in full.`);
    return rows;
  });
  await payments.dispatchRefunds(refunds);
  realtime.toTrip(tripId, 'trip'); realtime.toTrip(tripId, 'message');
  res.json({ ok: true, refunds: refunds.filter(Boolean).length });
}));

router.post('/:id/lock', asyncHandler(async (req, res) => {
  const out = await bookings.lockTrip(idParam(req), req.user);
  res.json({ ok: true, bookings: out.bookings.length });
}));

// ---- deposits -----------------------------------------------------------------------------
const depositSchema = z.object({
  amount: z.number().int().positive(),
  phone: z.string().optional(),
});

router.post('/:id/deposits', validate(depositSchema), asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireActive(me);
  const phone = normalizePhone(req.body.phone || req.user.phone);
  if (!phone) throw new HttpError(400, 'Enter a Safaricom number like 0712 345 678');
  const row = await payments.startDeposit({ trip, user: req.user, amount: req.body.amount, phone });
  res.status(202).json({ request_id: row.request_id, status: row.status, amount: row.amount, phone: row.phone });
}));

// ---- ledger, messages, bookings -------------------------------------------------------------
router.get('/:id/ledger', asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireActive(me);
  const r = await pool.query(
    `SELECT x.txn_id, x.type, x.amount, x.mpesa_ref, x.note, x.created_at, u.full_name
       FROM transactions x LEFT JOIN users u ON u.user_id = x.user_id
      WHERE x.trip_id = $1 ORDER BY x.created_at DESC, x.txn_id DESC`,
    [trip.trip_id]
  );
  res.json({ entries: r.rows });
}));

router.get('/:id/messages', asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireActive(me);
  if (!trip.is_group) return res.json({ messages: [] });
  const r = await pool.query(
    `SELECT m.message_id, m.body, m.is_system, m.sent_at, m.user_id, u.full_name
       FROM group_messages m LEFT JOIN users u ON u.user_id = m.user_id
      WHERE m.group_id = $1 ORDER BY m.sent_at DESC, m.message_id DESC LIMIT 100`,
    [trip.group_id]
  );
  res.json({ messages: r.rows.reverse() });
}));

router.post('/:id/messages', validate(z.object({ body: z.string().trim().min(1).max(1000) })), asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireActive(me);
  if (!trip.is_group) throw new HttpError(400, 'Chat is only available in group trips');
  await pool.query('INSERT INTO group_messages (group_id, user_id, body) VALUES ($1,$2,$3)', [trip.group_id, req.user.user_id, req.body.body]);
  realtime.toTrip(trip.trip_id, 'message');
  res.status(201).json({ ok: true });
}));

router.get('/:id/bookings', asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireActive(me);
  const r = await pool.query(
    `SELECT b.booking_id, b.item_id, b.amount, b.status, b.requested_at, b.responded_at, i.title, l.name AS listing_name, v.business_name
       FROM bookings b JOIN itinerary_items i ON i.item_id = b.item_id
       JOIN vendor_listings l ON l.listing_id = b.listing_id JOIN users v ON v.user_id = b.vendor_id
      WHERE b.trip_id = $1 ORDER BY i.start_at`,
    [trip.trip_id]
  );
  res.json({ bookings: r.rows });
}));

// ---- leaving a group ------------------------------------------------------------------------
router.post('/:id/leave', asyncHandler(async (req, res) => {
  const tripId = idParam(req);
  const refund = await withTx(async (db) => {
    const trip = await trips.getTrip(db, tripId);
    const me = await trips.membership(db, trip, req.user.user_id);
    if (!me || !trip.is_group) throw new HttpError(404, 'Trip not found');
    if (me.is_admin) throw new HttpError(400, 'The admin cannot leave. Cancel the trip instead.');
    requireActive(me); requireSaving(trip);
    await db.query(`UPDATE group_members SET status='left' WHERE group_id=$1 AND user_id=$2`, [trip.group_id, req.user.user_id]);
    const row = await payments.queueRefund(db, tripId, req.user.user_id);
    const after = await trips.summarize(db, trip);
    await systemMessage(db, trip.group_id, `${req.user.full_name} left the trip. The share per person is now ${kes(after.quota)} for ${after.n} ${after.n === 1 ? 'person' : 'people'}.`);
    return row;
  });
  await payments.dispatchRefunds([refund]);
  realtime.toTrip(tripId, 'trip'); realtime.toTrip(tripId, 'message');
  res.json({ ok: true });
}));

// ---- itinerary ------------------------------------------------------------------------------
async function itineraryPayload(trip) {
  const s = await trips.summarize(pool, trip);
  const { legs, warnings } = await analyseItinerary(s.items);
  const lines = new Map(s.item_lines.map((l) => [l.item_id, l.line_total]));
  const ids = s.items.map((i) => i.listing_id).filter(Boolean);
  const photos = ids.length
    ? new Map((await pool.query('SELECT listing_id, image_path FROM vendor_listings WHERE listing_id = ANY($1)', [ids])).rows.map((r) => [r.listing_id, r.image_path]))
    : new Map();
  return {
    items: s.items.map((i) => ({ ...i, line_total: lines.get(i.item_id), image_path: photos.get(i.listing_id) || null })),
    legs, warnings,
    cost: { n: s.n, items_total: s.items_total, buffer_percent: s.buffer_percent, buffer_amount: s.buffer_amount, quota: s.quota, target: s.target },
  };
}

router.get('/:id/itinerary', asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireActive(me);
  res.json(await itineraryPayload(trip));
}));

const itemSchema = z.object({
  listing_id: z.number().int().positive().optional(),
  title: z.string().trim().min(2).max(100).optional(),
  type: z.enum(['stay', 'transport', 'activity', 'other']).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  start_at: z.coerce.date(),
  end_at: z.coerce.date(),
  quantity: z.number().int().min(1).max(60).default(1),
  unit_price: z.number().int().min(0).max(10000000).optional(),
  price_basis: z.enum(['per_person', 'flat']).optional(),
}).refine((v) => v.end_at > v.start_at, { path: ['end_at'], message: 'The end time must be after the start time' });

router.post('/:id/itinerary', validate(itemSchema), asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireManager(trip, me); requireSaving(trip);
  const d = req.body;
  let base = { title: d.title, type: d.type || 'other', latitude: d.latitude ?? null, longitude: d.longitude ?? null, unit_price: d.unit_price ?? 0, price_basis: d.price_basis || 'per_person' };
  if (d.listing_id) {
    const l = (await pool.query(
      `SELECT l.* FROM vendor_listings l JOIN users u ON u.user_id = l.vendor_id
        WHERE l.listing_id=$1 AND l.active AND u.vendor_status='approved'`, [d.listing_id]
    )).rows[0];
    if (!l) throw new HttpError(404, 'That listing is not available');
    base = { title: l.name, type: l.type, latitude: l.latitude, longitude: l.longitude, unit_price: l.price, price_basis: l.price_basis };
  }
  if (!base.title) throw new HttpError(400, 'title: Give this stop a name');
  const r = await pool.query(
    `INSERT INTO itinerary_items (trip_id, listing_id, title, type, latitude, longitude, start_at, end_at, quantity, unit_price, price_basis)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING item_id`,
    [trip.trip_id, d.listing_id || null, base.title, base.type, base.latitude, base.longitude, d.start_at, d.end_at, d.quantity, base.unit_price, base.price_basis]
  );
  const after = await trips.summarize(pool, trip);
  await systemMessage(pool, trip.group_id, `${req.user.full_name} added ${base.title}. The share per person is now ${kes(after.quota)}.`);
  realtime.toTrip(trip.trip_id, 'trip'); realtime.toTrip(trip.trip_id, 'message');
  res.status(201).json({ item_id: r.rows[0].item_id });
}));

const itemPatch = z.object({
  start_at: z.coerce.date().optional(), end_at: z.coerce.date().optional(),
  quantity: z.number().int().min(1).max(60).optional(), title: z.string().trim().min(2).max(100).optional(),
});

router.patch('/:id/itinerary/:itemId', validate(itemPatch), asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireManager(trip, me); requireSaving(trip);
  const d = req.body;
  try {
    const r = await pool.query(
      `UPDATE itinerary_items SET start_at = COALESCE($3, start_at), end_at = COALESCE($4, end_at),
              quantity = COALESCE($5, quantity), title = COALESCE($6, title)
        WHERE item_id=$1 AND trip_id=$2 RETURNING item_id`,
      [intParamLocal(req.params.itemId), trip.trip_id, d.start_at ?? null, d.end_at ?? null, d.quantity ?? null, d.title ?? null]
    );
    if (!r.rowCount) throw new HttpError(404, 'Item not found');
  } catch (err) {
    if (err.code === '23514') throw new HttpError(400, 'The end time must be after the start time');
    throw err;
  }
  realtime.toTrip(trip.trip_id, 'trip');
  res.json({ ok: true });
}));

router.delete('/:id/itinerary/:itemId', asyncHandler(async (req, res) => {
  const { trip, me } = await trips.loadForUser(pool, idParam(req), req.user);
  requireManager(trip, me); requireSaving(trip);
  const r = await pool.query('DELETE FROM itinerary_items WHERE item_id=$1 AND trip_id=$2', [intParamLocal(req.params.itemId), trip.trip_id]);
  if (!r.rowCount) throw new HttpError(404, 'Item not found');
  realtime.toTrip(trip.trip_id, 'trip');
  res.json({ ok: true });
}));

module.exports = router;
