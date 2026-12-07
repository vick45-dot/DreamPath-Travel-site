const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');
const config = require('../config');
const { pool, withTx } = require('../db/pool');
const realtime = require('../lib/realtime');
const { HttpError, asyncHandler } = require('../lib/errors');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const trips = require('../services/trips');
const payments = require('../services/payments');
const bookings = require('../services/bookings');
const jobs = require('../services/jobs');
const images = require('../services/images');
const { notify, systemMessage } = require('../services/notify');

const kes = (n) => `KES ${n.toLocaleString('en-KE')}`;
const intParam = (v, what = 'Item') => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(404, `${what} not found`);
  return n;
};

// ---------------------------------------------------------------- join by invite link
const join = express.Router();

async function groupByCode(db, code) {
  const r = await db.query(
    `SELECT g.*, t.title, t.destination, t.departure_at, t.status, t.trip_id AS tid, u.full_name AS admin_name
       FROM group_accounts g JOIN trips t ON t.trip_id = g.trip_id JOIN users u ON u.user_id = g.admin_id
      WHERE g.invite_code = $1`,
    [String(code).toUpperCase()]
  );
  if (!r.rowCount) throw new HttpError(404, 'This invite link is not valid');
  return r.rows[0];
}

join.get('/:code', asyncHandler(async (req, res) => {
  const g = await groupByCode(pool, req.params.code);
  const trip = await trips.getTrip(pool, g.tid);
  const s = await trips.summarize(pool, trip);
  const closed = g.status !== 'saving' || new Date(g.deposit_deadline) < new Date();
  res.json({
    title: g.title, destination: g.destination, departure_at: g.departure_at, admin_name: g.admin_name,
    deposit_amount: g.deposit_amount, deposit_deadline: g.deposit_deadline,
    members: s.members.filter((m) => trips.ACTIVE.includes(m.status)).length, quota: s.quota, closed,
  });
}));

join.post('/:code', requireAuth, asyncHandler(async (req, res) => {
  const out = await withTx(async (db) => {
    const g = await groupByCode(db, req.params.code);
    if (g.status !== 'saving') throw new HttpError(409, 'This trip is no longer taking members');
    if (new Date(g.deposit_deadline) < new Date()) throw new HttpError(409, 'The deposit deadline has passed, so this group is closed');
    const existing = (await db.query('SELECT status FROM group_members WHERE group_id=$1 AND user_id=$2', [g.group_id, req.user.user_id])).rows[0];
    if (existing && trips.ACTIVE.includes(existing.status)) return { trip_id: g.tid, already: true };
    if (existing && existing.status === 'pruned') throw new HttpError(403, 'You were removed from this trip and cannot rejoin');
    if (existing) await db.query(`UPDATE group_members SET status='joined', joined_at=now() WHERE group_id=$1 AND user_id=$2`, [g.group_id, req.user.user_id]);
    else await db.query(`INSERT INTO group_members (group_id, user_id) VALUES ($1,$2)`, [g.group_id, req.user.user_id]);
    const trip = await trips.getTrip(db, g.tid);
    const after = await trips.summarize(db, trip);
    await systemMessage(db, g.group_id, `${req.user.full_name} joined. The share per person is now ${kes(after.quota)} for ${after.n} people.`);
    await notify(db, { userId: g.admin_id, tripId: g.tid, kind: 'joined', body: `${req.user.full_name} joined ${g.title}.`, dedupeKey: `joined:${g.group_id}:${req.user.user_id}:${Date.now()}` });
    return { trip_id: g.tid };
  });
  realtime.toTrip(out.trip_id, 'trip'); realtime.toTrip(out.trip_id, 'message');
  res.json(out);
}));

// ---------------------------------------------------------------- payments and M-Pesa callbacks
const pay = express.Router();

pay.get('/payments/:id', requireAuth, asyncHandler(async (req, res) => {
  const r = await pool.query(
    `SELECT request_id, trip_id, kind, amount, status, failure_reason, mpesa_ref FROM payment_requests WHERE request_id=$1 AND user_id=$2`,
    [intParam(req.params.id, 'Payment'), req.user.user_id]
  );
  if (!r.rowCount) throw new HttpError(404, 'Payment not found');
  res.json(r.rows[0]);
}));

function checkSecret(req) {
  const a = Buffer.from(String(req.params.secret));
  const b = Buffer.from(config.mpesa.callbackSecret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(403, 'Forbidden');
}
const ack = (res) => res.json({ ResultCode: 0, ResultDesc: 'Accepted' });

pay.post('/mpesa/callback/:secret', asyncHandler(async (req, res) => {
  checkSecret(req);
  await payments.handleStkCallback(req.body);
  ack(res);
}));
pay.post('/mpesa/b2c/result/:secret', asyncHandler(async (req, res) => {
  checkSecret(req);
  await payments.handleB2cResult(req.body);
  ack(res);
}));
pay.post('/mpesa/b2c/timeout/:secret', asyncHandler(async (req, res) => { checkSecret(req); ack(res); }));

// ---------------------------------------------------------------- marketplace listings
const listings = express.Router();

listings.get('/', asyncHandler(async (req, res) => {
  const { type, q } = req.query;
  const params = [];
  let where = `l.active AND u.vendor_status = 'approved'`;
  if (['stay', 'transport', 'activity'].includes(type)) { params.push(type); where += ` AND l.type = $${params.length}`; }
  if (q) { params.push(`%${String(q).slice(0, 60)}%`); where += ` AND (l.name ILIKE $${params.length} OR l.town ILIKE $${params.length} OR l.description ILIKE $${params.length})`; }
  const r = await pool.query(
    `SELECT l.listing_id, l.type, l.name, l.description, l.price, l.price_basis, l.town, l.latitude, l.longitude, l.image_path, u.business_name
       FROM vendor_listings l JOIN users u ON u.user_id = l.vendor_id WHERE ${where} ORDER BY l.type, l.name`,
    params
  );
  res.json({ listings: r.rows });
}));

const listingSchema = z.object({
  type: z.enum(['stay', 'transport', 'activity']),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(600).default(''),
  price: z.number().int().min(0).max(10000000),
  price_basis: z.enum(['per_person', 'flat']),
  town: z.string().trim().max(60).default(''),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const vendorOnly = [requireAuth, requireRole('vendor')];

listings.get('/mine', ...vendorOnly, asyncHandler(async (req, res) => {
  const r = await pool.query('SELECT * FROM vendor_listings WHERE vendor_id=$1 AND active ORDER BY created_at DESC', [req.user.user_id]);
  res.json({ listings: r.rows });
}));

listings.post('/', ...vendorOnly, validate(listingSchema), asyncHandler(async (req, res) => {
  const d = req.body;
  const r = await pool.query(
    `INSERT INTO vendor_listings (vendor_id, type, name, description, price, price_basis, town, latitude, longitude)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING listing_id`,
    [req.user.user_id, d.type, d.name, d.description, d.price, d.price_basis, d.town, d.latitude, d.longitude]
  );
  res.status(201).json({ listing_id: r.rows[0].listing_id });
}));

listings.patch('/:id', ...vendorOnly, validate(listingSchema.partial()), asyncHandler(async (req, res) => {
  const d = req.body;
  const r = await pool.query(
    `UPDATE vendor_listings SET type=COALESCE($3,type), name=COALESCE($4,name), description=COALESCE($5,description),
            price=COALESCE($6,price), price_basis=COALESCE($7,price_basis), town=COALESCE($8,town),
            latitude=COALESCE($9,latitude), longitude=COALESCE($10,longitude)
      WHERE listing_id=$1 AND vendor_id=$2 RETURNING listing_id`,
    [intParam(req.params.id, 'Listing'), req.user.user_id, d.type ?? null, d.name ?? null, d.description ?? null, d.price ?? null, d.price_basis ?? null, d.town ?? null, d.latitude ?? null, d.longitude ?? null]
  );
  if (!r.rowCount) throw new HttpError(404, 'Listing not found');
  res.json({ ok: true });
}));

listings.post('/:id/image', ...vendorOnly, asyncHandler(async (req, res) => {
  const id = intParam(req.params.id, 'Listing');
  const row = (await pool.query('SELECT image_path FROM vendor_listings WHERE listing_id=$1 AND vendor_id=$2', [id, req.user.user_id])).rows[0];
  if (!row) throw new HttpError(404, 'Listing not found');
  const imagePath = images.saveListingImage(id, req.body && req.body.data);
  await pool.query('UPDATE vendor_listings SET image_path=$1 WHERE listing_id=$2', [imagePath, id]);
  images.removeImage(row.image_path);
  res.status(201).json({ image_path: imagePath });
}));

listings.delete('/:id/image', ...vendorOnly, asyncHandler(async (req, res) => {
  const id = intParam(req.params.id, 'Listing');
  const row = (await pool.query('SELECT image_path FROM vendor_listings WHERE listing_id=$1 AND vendor_id=$2', [id, req.user.user_id])).rows[0];
  if (!row) throw new HttpError(404, 'Listing not found');
  await pool.query('UPDATE vendor_listings SET image_path=NULL WHERE listing_id=$1', [id]);
  images.removeImage(row.image_path);
  res.json({ ok: true });
}));

listings.delete('/:id', ...vendorOnly, asyncHandler(async (req, res) => {
  const r = await pool.query('UPDATE vendor_listings SET active=FALSE WHERE listing_id=$1 AND vendor_id=$2', [intParam(req.params.id, 'Listing'), req.user.user_id]);
  if (!r.rowCount) throw new HttpError(404, 'Listing not found');
  res.json({ ok: true });
}));

// ---------------------------------------------------------------- vendor bookings
const vendor = express.Router();
vendor.use(requireAuth, requireRole('vendor'));

vendor.get('/bookings', asyncHandler(async (req, res) => {
  const r = await pool.query(
    `SELECT b.booking_id, b.amount, b.status, b.requested_at, i.title, i.start_at, i.end_at, i.quantity, t.title AS trip_title, t.departure_at,
            (SELECT COUNT(*) FROM group_members m JOIN group_accounts g ON g.group_id = m.group_id
              WHERE g.trip_id = t.trip_id AND m.status IN ('joined','committed'))::int AS group_size
       FROM bookings b JOIN itinerary_items i ON i.item_id = b.item_id JOIN trips t ON t.trip_id = b.trip_id
      WHERE b.vendor_id = $1 ORDER BY (b.status = 'requested') DESC, b.requested_at DESC`,
    [req.user.user_id]
  );
  res.json({ bookings: r.rows });
}));

vendor.post('/bookings/:id/respond', validate(z.object({ decision: z.enum(['confirm', 'decline']) })), asyncHandler(async (req, res) => {
  await bookings.respond(intParam(req.params.id, 'Booking'), req.user.user_id, req.body.decision);
  res.json({ ok: true });
}));

// ---------------------------------------------------------------- admin
const admin = express.Router();
admin.use(requireAuth, requireRole('admin'));

admin.get('/overview', asyncHandler(async (_req, res) => {
  const r = await pool.query(
    `SELECT (SELECT COUNT(*) FROM users WHERE role='traveller')::int AS travellers,
            (SELECT COUNT(*) FROM users WHERE role='vendor' AND vendor_status='approved')::int AS vendors,
            (SELECT COUNT(*) FROM users WHERE role='vendor' AND vendor_status='pending')::int AS pending_vendors,
            (SELECT COUNT(*) FROM trips)::int AS trips,
            (SELECT COUNT(*) FROM trips WHERE status='locked')::int AS locked_trips,
            (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='deposit')::int AS deposits,
            (SELECT COALESCE(-SUM(amount),0) FROM transactions WHERE type='refund')::int AS refunds,
            (SELECT COUNT(*) FROM transactions)::int AS ledger_entries`
  );
  res.json(r.rows[0]);
}));

admin.get('/vendors', asyncHandler(async (_req, res) => {
  const r = await pool.query(
    `SELECT u.user_id, u.business_name, u.full_name, u.email, u.phone, u.vendor_status, u.created_at,
            (SELECT COUNT(*) FROM vendor_listings l WHERE l.vendor_id = u.user_id AND l.active)::int AS listings
       FROM users u WHERE u.role='vendor' ORDER BY (u.vendor_status = 'pending') DESC, u.created_at DESC`
  );
  res.json({ vendors: r.rows });
}));

admin.post('/vendors/:id/status', validate(z.object({ status: z.enum(['approved', 'suspended']) })), asyncHandler(async (req, res) => {
  const r = await pool.query(`UPDATE users SET vendor_status=$2 WHERE user_id=$1 AND role='vendor' RETURNING user_id`, [intParam(req.params.id, 'Vendor'), req.body.status]);
  if (!r.rowCount) throw new HttpError(404, 'Vendor not found');
  await notify(pool, { userId: r.rows[0].user_id, kind: 'vendor_status', body: req.body.status === 'approved' ? 'Your business was approved. Your listings are now visible to travellers.' : 'Your business was suspended. Contact DreamPath support.', dedupeKey: `vendor_status:${r.rows[0].user_id}:${req.body.status}:${Date.now()}` });
  res.json({ ok: true });
}));

admin.post('/run-jobs', asyncHandler(async (_req, res) => res.json(await jobs.runJobs())));

// ---------------------------------------------------------------- notifications
const notifications = express.Router();
notifications.use(requireAuth);

notifications.get('/', asyncHandler(async (req, res) => {
  const r = await pool.query(
    `SELECT notification_id, trip_id, kind, body, read_at, created_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC, notification_id DESC LIMIT 30`,
    [req.user.user_id]
  );
  res.json({ notifications: r.rows, unread: r.rows.filter((n) => !n.read_at).length });
}));

notifications.post('/read', asyncHandler(async (req, res) => {
  await pool.query('UPDATE notifications SET read_at = now() WHERE user_id=$1 AND read_at IS NULL', [req.user.user_id]);
  res.json({ ok: true });
}));

module.exports = { join, pay, listings, vendor, admin, notifications };
