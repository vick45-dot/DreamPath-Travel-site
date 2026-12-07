const request = require('supertest');
const { createApp } = require('../src/app');
const { migrate } = require('../src/db/migrate');
const { pool } = require('../src/db/pool');
const jobs = require('../src/services/jobs');

const app = createApp();
let counter = 0;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const days = (n, hour = 7) => { const d = new Date(Date.now() + n * 86400000); d.setUTCHours(hour, 0, 0, 0); return d.toISOString(); };

async function register(name, extra = {}) {
  counter += 1;
  const res = await request(app).post('/api/auth/register').send({
    full_name: name, email: `${name.toLowerCase().replace(/\s/g, '.')}.${counter}@test.dev`,
    phone: `07${String(10000000 + counter).padStart(8, '0')}`, password: 'Passw0rdTest', consent: true, ...extra,
  });
  expect(res.status).toBe(201);
  return { ...res.body, auth: auth(res.body.token) };
}

async function makeAdminUser() {
  const u = await register('Site Admin');
  await pool.query(`UPDATE users SET role='admin' WHERE user_id=$1`, [u.user.user_id]);
  return u;
}

async function groupTrip(admin, overrides = {}) {
  const res = await request(app).post('/api/trips').set(admin.auth).send({
    title: 'Test trip', destination: 'Lake Nakuru', departure_at: days(30), buffer_percent: 10,
    group: { deposit_amount: 2000, deposit_deadline: days(5) }, ...overrides,
  });
  expect(res.status).toBe(201);
  const tripId = res.body.trip_id;
  const detail = await request(app).get(`/api/trips/${tripId}`).set(admin.auth);
  return { tripId, code: detail.body.trip.group.invite_code };
}

const addFlatItem = (admin, tripId, price = 60000, extra = {}) =>
  request(app).post(`/api/trips/${tripId}/itinerary`).set(admin.auth).send({
    title: 'Van hire', type: 'transport', latitude: -0.3031, longitude: 36.08, start_at: days(30, 5), end_at: days(30, 8),
    unit_price: price, price_basis: 'flat', ...extra,
  });

const join = (user, code) => request(app).post(`/api/join/${code}`).set(user.auth);
const detail = async (user, tripId) => (await request(app).get(`/api/trips/${tripId}`).set(user.auth)).body;

async function waitForPayment(user, requestId) {
  for (let i = 0; i < 40; i++) {
    const r = await request(app).get(`/api/payments/${requestId}`).set(user.auth);
    if (r.body.status !== 'pending') return r.body;
    await new Promise((ok) => setTimeout(ok, 50));
  }
  throw new Error('payment stayed pending');
}

async function pay(user, tripId, amount, phone) {
  const r = await request(app).post(`/api/trips/${tripId}/deposits`).set(user.auth).send({ amount, ...(phone ? { phone } : {}) });
  if (r.status !== 202) return { http: r };
  return { http: r, result: await waitForPayment(user, r.body.request_id) };
}

const ledgerFor = async (tripId) => (await pool.query('SELECT * FROM transactions WHERE trip_id=$1 ORDER BY txn_id', [tripId])).rows;

beforeAll(async () => {
  await migrate();
  await pool.query('TRUNCATE users, trips, vendor_listings, notifications, transactions RESTART IDENTITY CASCADE');
});
afterAll(() => pool.end());

describe('Accounts and access', () => {
  test('registers, logs in and reads the profile', async () => {
    const u = await register('Amina Wekesa');
    expect(u.user.role).toBe('traveller');
    expect(u.user.phone).toMatch(/^2547/);
    const login = await request(app).post('/api/auth/login').send({ email: u.user.email, password: 'Passw0rdTest' });
    expect(login.status).toBe(200);
    const me = await request(app).get('/api/auth/me').set(auth(login.body.token));
    expect(me.body.user.full_name).toBe('Amina Wekesa');
    expect(me.body.user).not.toHaveProperty('password_hash');
  });
  test('rejects weak passwords, bad phones and missing consent', async () => {
    const base = { full_name: 'Test User', email: 'weak@test.dev', phone: '0712345678', password: 'Passw0rdTest', consent: true };
    expect((await request(app).post('/api/auth/register').send({ ...base, password: 'short1' })).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({ ...base, password: 'nodigitshere' })).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({ ...base, phone: '12345' })).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({ ...base, consent: false })).status).toBe(400);
  });
  test('rejects a duplicate email and a wrong password', async () => {
    const u = await register('Brian Mwangi');
    const dup = await request(app).post('/api/auth/register').send({ full_name: 'Other', email: u.user.email, phone: '0799999999', password: 'Passw0rdTest', consent: true });
    expect(dup.status).toBe(409);
    const bad = await request(app).post('/api/auth/login').send({ email: u.user.email, password: 'WrongPass1' });
    expect(bad.status).toBe(401);
  });
  test('stores passwords hashed', async () => {
    const u = await register('Hash Check');
    const row = (await pool.query('SELECT password_hash FROM users WHERE user_id=$1', [u.user.user_id])).rows[0];
    expect(row.password_hash).toMatch(/^\$2[aby]\$/);
    expect(row.password_hash).not.toContain('Passw0rdTest');
  });
  test('protected routes need a valid token', async () => {
    expect((await request(app).get('/api/trips')).status).toBe(401);
    expect((await request(app).get('/api/trips').set(auth('not-a-token'))).status).toBe(401);
  });
  test('a stranger cannot see, pay into or read another group\'s trip', async () => {
    const owner = await register('Trip Owner');
    const stranger = await register('Stranger Danger');
    const { tripId } = await groupTrip(owner);
    expect((await request(app).get(`/api/trips/${tripId}`).set(stranger.auth)).status).toBe(404);
    expect((await request(app).get(`/api/trips/${tripId}/ledger`).set(stranger.auth)).status).toBe(404);
    expect((await request(app).get(`/api/trips/${tripId}/messages`).set(stranger.auth)).status).toBe(404);
    expect((await request(app).post(`/api/trips/${tripId}/deposits`).set(stranger.auth).send({ amount: 100 })).status).toBe(404);
    expect((await request(app).get('/api/trips').set(stranger.auth)).body.trips).toHaveLength(0);
  });
  test('travellers cannot use admin or vendor routes', async () => {
    const u = await register('Plain Traveller');
    expect((await request(app).get('/api/admin/overview').set(u.auth)).status).toBe(403);
    expect((await request(app).get('/api/vendor/bookings').set(u.auth)).status).toBe(403);
  });
});

describe('Group trips, quotas and commitment deposits', () => {
  test('creating a trip validates dates and the buffer', async () => {
    const u = await register('Validation User');
    const past = await request(app).post('/api/trips').set(u.auth).send({ title: 'Old', destination: 'X', departure_at: days(-1) });
    expect(past.status).toBe(400);
    const buf = await request(app).post('/api/trips').set(u.auth).send({ title: 'Big buffer', destination: 'Nakuru', departure_at: days(10), buffer_percent: 25 });
    expect(buf.status).toBe(400);
    const late = await request(app).post('/api/trips').set(u.auth).send({ title: 'Late', destination: 'Nakuru', departure_at: days(10), group: { deposit_amount: 1000, deposit_deadline: days(12) } });
    expect(late.status).toBe(400);
  });

  test('quotas follow the number of members and the itinerary', async () => {
    const admin = await register('Admin One'); const m1 = await register('Member One'); const m2 = await register('Member Two');
    const { tripId, code } = await groupTrip(admin);
    expect((await addFlatItem(admin, tripId, 60000)).status).toBe(201);
    expect((await detail(admin, tripId)).summary.quota).toBe(66000); // 60,000 + 10%, one person
    await join(m1, code); await join(m2, code);
    const d = await detail(admin, tripId);
    expect(d.summary.n).toBe(3);
    expect(d.summary.quota).toBe(22000);
    expect(d.summary.buffer_amount).toBe(6000);
  });

  test('joining twice is harmless and only the admin can edit the itinerary', async () => {
    const admin = await register('Admin Two'); const m = await register('Member Three');
    const { tripId, code } = await groupTrip(admin);
    expect((await join(m, code)).status).toBe(200);
    expect((await join(m, code)).body.already).toBe(true);
    expect((await addFlatItem(m, tripId)).status).toBe(403);
    expect((await request(app).patch(`/api/trips/${tripId}`).set(m.auth).send({ buffer_percent: 0 })).status).toBe(403);
  });

  test('paying the commitment deposit makes a member committed', async () => {
    const admin = await register('Admin Three'); const m = await register('Member Four');
    const { tripId, code } = await groupTrip(admin);
    await addFlatItem(admin, tripId, 40000); await join(m, code);
    const first = await pay(m, tripId, 1000);
    expect(first.result.status).toBe('success');
    expect((await detail(m, tripId)).me.status).toBe('joined');
    await pay(m, tripId, 1000);
    const after = await detail(m, tripId);
    expect(after.me.status).toBe('committed');
    expect(after.me.deposit_paid).toBe(true);
    expect(after.me.paid).toBe(2000);
  });

  test('cannot overpay the remaining share or pay below the minimum', async () => {
    const u = await register('Solo Saver');
    const t = await request(app).post('/api/trips').set(u.auth).send({ title: 'Solo', destination: 'Diani', departure_at: days(40) });
    const tripId = t.body.trip_id;
    await addFlatItem(u, tripId, 5000);
    expect((await pay(u, tripId, 5001)).http.status).toBe(400);
    expect((await pay(u, tripId, 5)).http.status).toBe(400);
    expect((await pay(u, tripId, 5000)).result.status).toBe('success');
    expect((await pay(u, tripId, 100)).http.status).toBe(409); // already paid in full
  });
});

describe('M-Pesa payments and the ledger', () => {
  test('a declined prompt creates no ledger entry', async () => {
    const u = await register('Declined Payer');
    const t = await request(app).post('/api/trips').set(u.auth).send({ title: 'Solo', destination: 'Diani', departure_at: days(40) });
    await addFlatItem(u, t.body.trip_id, 3000);
    const r = await pay(u, t.body.trip_id, 1000, '0700000000');
    expect(r.result.status).toBe('failed');
    expect(r.result.failure_reason).toMatch(/cancelled/i);
    expect(await ledgerFor(t.body.trip_id)).toHaveLength(0);
  });

  test('a confirmed payment writes exactly one ledger entry, even if Safaricom calls back twice', async () => {
    const u = await register('Callback Payer');
    const t = await request(app).post('/api/trips').set(u.auth).send({ title: 'Solo', destination: 'Diani', departure_at: days(40) });
    const tripId = t.body.trip_id;
    await addFlatItem(u, tripId, 3000);
    const reqRow = (await pool.query(
      `INSERT INTO payment_requests (user_id, trip_id, kind, amount, phone, provider_ref) VALUES ($1,$2,'deposit',1500,'254712345678','ws_CO_TEST1') RETURNING request_id`,
      [u.user.user_id, tripId]
    )).rows[0];
    const body = { Body: { stkCallback: { MerchantRequestID: 'm1', CheckoutRequestID: 'ws_CO_TEST1', ResultCode: 0, ResultDesc: 'ok',
      CallbackMetadata: { Item: [{ Name: 'Amount', Value: 1500 }, { Name: 'MpesaReceiptNumber', Value: 'RCPT-ONCE-1' }] } } } };
    const path = '/api/mpesa/callback/test-callback-secret';
    expect((await request(app).post(path).send(body)).status).toBe(200);
    expect((await request(app).post(path).send(body)).status).toBe(200);
    const rows = await ledgerFor(tripId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'deposit', amount: 1500, mpesa_ref: 'RCPT-ONCE-1' });
    expect((await pool.query('SELECT status FROM payment_requests WHERE request_id=$1', [reqRow.request_id])).rows[0].status).toBe('success');
  });

  test('a callback with the wrong secret or the wrong amount is rejected', async () => {
    const u = await register('Wrong Amount');
    const t = await request(app).post('/api/trips').set(u.auth).send({ title: 'Solo', destination: 'Diani', departure_at: days(40) });
    const tripId = t.body.trip_id;
    await addFlatItem(u, tripId, 3000);
    await pool.query(`INSERT INTO payment_requests (user_id, trip_id, kind, amount, phone, provider_ref) VALUES ($1,$2,'deposit',1000,'254712345678','ws_CO_TEST2')`, [u.user.user_id, tripId]);
    const body = (amount) => ({ Body: { stkCallback: { CheckoutRequestID: 'ws_CO_TEST2', ResultCode: 0, ResultDesc: 'ok',
      CallbackMetadata: { Item: [{ Name: 'Amount', Value: amount }, { Name: 'MpesaReceiptNumber', Value: 'RCPT-BAD' }] } } } });
    expect((await request(app).post('/api/mpesa/callback/wrong-secret').send(body(1000))).status).toBe(403);
    await request(app).post('/api/mpesa/callback/test-callback-secret').send(body(999));
    expect(await ledgerFor(tripId)).toHaveLength(0);
  });

  test('the ledger cannot be edited or deleted, even directly in the database', async () => {
    const u = await register('Ledger Check');
    const t = await request(app).post('/api/trips').set(u.auth).send({ title: 'Solo', destination: 'Diani', departure_at: days(40) });
    await addFlatItem(u, t.body.trip_id, 3000);
    await pay(u, t.body.trip_id, 1000);
    await expect(pool.query('UPDATE transactions SET amount = 1 WHERE trip_id=$1', [t.body.trip_id])).rejects.toThrow(/append-only/);
    await expect(pool.query('DELETE FROM transactions WHERE trip_id=$1', [t.body.trip_id])).rejects.toThrow(/append-only/);
    expect(await ledgerFor(t.body.trip_id)).toHaveLength(1);
  });
});

describe('Member pruning and refunds', () => {
  test('after the deadline, unpaid members are removed, refunded, and everyone\'s share is recalculated', async () => {
    const admin = await register('Prune Admin'); const paid = await register('Paid Member');
    const partial = await register('Partial Member'); const idle = await register('Idle Member');
    const { tripId, code } = await groupTrip(admin);
    await addFlatItem(admin, tripId, 60000);
    for (const m of [paid, partial, idle]) await join(m, code);
    expect((await detail(admin, tripId)).summary.quota).toBe(16500); // 66,000 / 4
    await pay(paid, tripId, 2000);
    await pay(partial, tripId, 500);

    await pool.query(`UPDATE group_accounts SET deposit_deadline = now() - interval '1 minute' WHERE trip_id=$1`, [tripId]);
    const out = await jobs.pruneExpired();
    expect(out.find((x) => x.tripId === tripId).pruned).toHaveLength(2);
    await new Promise((ok) => setTimeout(ok, 150)); // let the simulated B2C refund settle

    const d = await detail(admin, tripId);
    const status = Object.fromEntries(d.summary.members.map((m) => [m.full_name, m.status]));
    expect(status).toEqual({ 'Prune Admin': 'joined', 'Paid Member': 'committed', 'Partial Member': 'pruned', 'Idle Member': 'pruned' });
    expect(d.summary.n).toBe(2);
    expect(d.summary.quota).toBe(33000); // 66,000 / 2

    const refund = (await ledgerFor(tripId)).find((x) => x.type === 'refund');
    expect(refund.amount).toBe(-500);
    const partialDetail = await detail(partial, tripId);
    expect(partialDetail.me.status).toBe('pruned');
    expect(partialDetail.me.paid).toBe(0);
    expect((await request(app).get(`/api/trips/${tripId}/ledger`).set(partial.auth)).status).toBe(403);
    expect((await join(partial, code)).status).toBe(409); // deadline has passed
  });

  test('running the job again does not remove or refund anyone twice', async () => {
    const admin = await register('Twice Admin'); const m = await register('Twice Member');
    const { tripId, code } = await groupTrip(admin);
    await addFlatItem(admin, tripId, 20000); await join(m, code); await pay(m, tripId, 800);
    await pool.query(`UPDATE group_accounts SET deposit_deadline = now() - interval '1 minute' WHERE trip_id=$1`, [tripId]);
    await jobs.runJobs(); await new Promise((ok) => setTimeout(ok, 150));
    await jobs.runJobs(); await new Promise((ok) => setTimeout(ok, 150));
    const refunds = (await ledgerFor(tripId)).filter((x) => x.type === 'refund');
    expect(refunds).toHaveLength(1);
  });

  test('the organiser is never pruned', async () => {
    const admin = await register('Exempt Admin');
    const { tripId } = await groupTrip(admin);
    await pool.query(`UPDATE group_accounts SET deposit_deadline = now() - interval '1 minute' WHERE trip_id=$1`, [tripId]);
    await jobs.pruneExpired();
    expect((await detail(admin, tripId)).me.status).toBe('joined');
  });

  test('leaving a group refunds the member and re-balances the share', async () => {
    const admin = await register('Leave Admin'); const m = await register('Leaver');
    const { tripId, code } = await groupTrip(admin);
    await addFlatItem(admin, tripId, 20000); await join(m, code); await pay(m, tripId, 1500);
    expect((await request(app).post(`/api/trips/${tripId}/leave`).set(admin.auth)).status).toBe(400);
    expect((await request(app).post(`/api/trips/${tripId}/leave`).set(m.auth)).status).toBe(200);
    await new Promise((ok) => setTimeout(ok, 150));
    expect((await ledgerFor(tripId)).find((x) => x.type === 'refund').amount).toBe(-1500);
    expect((await detail(admin, tripId)).summary.n).toBe(1);
  });

  test('cancelling before lock-in refunds everyone in full', async () => {
    const admin = await register('Cancel Admin'); const m = await register('Cancel Member');
    const { tripId, code } = await groupTrip(admin);
    await addFlatItem(admin, tripId, 20000); await join(m, code);
    await pay(admin, tripId, 3000); await pay(m, tripId, 2500);
    expect((await request(app).post(`/api/trips/${tripId}/cancel`).set(m.auth)).status).toBe(403);
    const res = await request(app).post(`/api/trips/${tripId}/cancel`).set(admin.auth);
    expect(res.status).toBe(200); expect(res.body.refunds).toBe(2);
    await new Promise((ok) => setTimeout(ok, 200));
    const rows = await ledgerFor(tripId);
    expect(rows.filter((x) => x.type === 'refund').map((x) => x.amount).sort((a, b) => a - b)).toEqual([-3000, -2500]);
    expect(rows.reduce((s, x) => s + x.amount, 0)).toBe(0);
    expect((await request(app).post(`/api/trips/${tripId}/cancel`).set(admin.auth)).status).toBe(409);
  });
});

describe('Itinerary and transit warnings', () => {
  test('warns when two activities are too close for the distance between them', async () => {
    const admin = await register('Map Admin');
    const { tripId } = await groupTrip(admin);
    await request(app).post(`/api/trips/${tripId}/itinerary`).set(admin.auth).send({ title: 'Game drive', type: 'activity', latitude: -0.3667, longitude: 36.0833, start_at: days(30, 3), end_at: days(30, 7) });
    await request(app).post(`/api/trips/${tripId}/itinerary`).set(admin.auth).send({ title: 'Hell\'s Gate', type: 'activity', latitude: -0.9, longitude: 36.317, start_at: new Date(new Date(days(30, 7)).getTime() + 20 * 60000).toISOString(), end_at: days(30, 10) });
    const r = await request(app).get(`/api/trips/${tripId}/itinerary`).set(admin.auth);
    expect(r.body.items).toHaveLength(2);
    expect(r.body.warnings).toHaveLength(1);
    expect(r.body.warnings[0].status).toBe('tight');
    expect(r.body.legs[0].distance_km).toBeGreaterThan(50);
  });
  test('rejects an item that ends before it starts', async () => {
    const admin = await register('Time Admin');
    const { tripId } = await groupTrip(admin);
    const r = await addFlatItem(admin, tripId, 1000, { start_at: days(30, 9), end_at: days(30, 8) });
    expect(r.status).toBe(400);
  });
});

describe('Vendors, bookings and lock-in', () => {
  test('pending vendors stay hidden until an admin approves them', async () => {
    const vendor = await register('Vendor Pending', { role: 'vendor', business_name: 'Pending Lodge' });
    expect(vendor.user.vendor_status).toBe('pending');
    const mk = await request(app).post('/api/listings').set(vendor.auth).send({ type: 'stay', name: 'Hidden Room', price: 2000, price_basis: 'per_person', latitude: -0.3, longitude: 36.08 });
    expect(mk.status).toBe(201);
    const names = async () => (await request(app).get('/api/listings')).body.listings.map((l) => l.name);
    expect(await names()).not.toContain('Hidden Room');
    const admin = await makeAdminUser();
    expect((await request(app).post(`/api/admin/vendors/${vendor.user.user_id}/status`).set(admin.auth).send({ status: 'approved' })).status).toBe(200);
    expect(await names()).toContain('Hidden Room');
  });

  test('a funded trip locks in, the vendor confirms, and the ledger records the booking', async () => {
    const admin = await makeAdminUser();
    const vendor = await register('Vendor Real', { role: 'vendor', business_name: 'Real Lodge' });
    const rival = await register('Vendor Rival', { role: 'vendor', business_name: 'Rival Lodge' });
    for (const v of [vendor, rival]) await request(app).post(`/api/admin/vendors/${v.user.user_id}/status`).set(admin.auth).send({ status: 'approved' });
    const listing = (await request(app).post('/api/listings').set(vendor.auth).send({ type: 'stay', name: 'Twin room', price: 4000, price_basis: 'per_person', latitude: -0.34, longitude: 36.07 })).body.listing_id;

    const organiser = await register('Lock Organiser'); const friend = await register('Lock Friend');
    const { tripId, code } = await groupTrip(organiser, { buffer_percent: 0 });
    await join(friend, code);
    expect((await request(app).post(`/api/trips/${tripId}/lock`).set(organiser.auth)).status).toBe(400); // nothing to book yet
    const add = await request(app).post(`/api/trips/${tripId}/itinerary`).set(organiser.auth).send({ listing_id: listing, start_at: days(30, 11), end_at: days(32, 7), quantity: 2 });
    expect(add.status).toBe(201);
    const d = await detail(organiser, tripId);
    expect(d.summary.quota).toBe(8000); // 4,000 x 2 nights per person
    expect((await request(app).post(`/api/trips/${tripId}/lock`).set(organiser.auth)).status).toBe(409); // nobody has paid

    await pay(organiser, tripId, 8000); await pay(friend, tripId, 8000);
    expect((await request(app).post(`/api/trips/${tripId}/lock`).set(friend.auth)).status).toBe(403);
    expect((await request(app).post(`/api/trips/${tripId}/lock`).set(organiser.auth)).status).toBe(200);
    expect((await detail(organiser, tripId)).trip.status).toBe('locked');
    expect((await addFlatItem(organiser, tripId)).status).toBe(409);
    expect((await request(app).post(`/api/trips/${tripId}/cancel`).set(organiser.auth)).status).toBe(409);

    const requests = (await request(app).get('/api/vendor/bookings').set(vendor.auth)).body.bookings;
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ status: 'requested', amount: 16000 });
    const id = requests[0].booking_id;
    expect((await request(app).post(`/api/vendor/bookings/${id}/respond`).set(rival.auth).send({ decision: 'confirm' })).status).toBe(404);
    expect((await request(app).post(`/api/vendor/bookings/${id}/respond`).set(vendor.auth).send({ decision: 'confirm' })).status).toBe(200);
    expect((await request(app).post(`/api/vendor/bookings/${id}/respond`).set(vendor.auth).send({ decision: 'confirm' })).status).toBe(409);

    const rows = await ledgerFor(tripId);
    expect(rows.find((x) => x.type === 'booking_payment').amount).toBe(-16000);
    expect(rows.reduce((s, x) => s + x.amount, 0)).toBe(0);
  });
});

describe('Vendor photos', () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  async function approvedVendor(name) {
    const admin = await makeAdminUser();
    const v = await register(name, { role: 'vendor', business_name: `${name} Ltd` });
    await request(app).post(`/api/admin/vendors/${v.user.user_id}/status`).set(admin.auth).send({ status: 'approved' });
    const id = (await request(app).post('/api/listings').set(v.auth).send({ type: 'stay', name: `${name} room`, price: 3000, price_basis: 'per_person', latitude: -0.3, longitude: 36.08 })).body.listing_id;
    return { v, id };
  }
  test('a vendor can add a photo and travellers see it on the listing', async () => {
    const { v, id } = await approvedVendor('Photo Vendor');
    const up = await request(app).post(`/api/listings/${id}/image`).set(v.auth).send({ data: PNG });
    expect(up.status).toBe(201);
    expect(up.body.image_path).toMatch(/^\/uploads\/listing-\d+-[a-f0-9]+\.png$/);
    const list = (await request(app).get('/api/listings')).body.listings.find((l) => l.listing_id === id);
    expect(list.image_path).toBe(up.body.image_path);
    const file = await request(app).get(up.body.image_path);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toMatch(/image\/png/);
    expect(file.headers['x-content-type-options']).toBe('nosniff');
  });
  test('rejects files that are not real images, even if they claim to be', async () => {
    const { v, id } = await approvedVendor('Fake Photo Vendor');
    const fake = 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
    expect((await request(app).post(`/api/listings/${id}/image`).set(v.auth).send({ data: fake })).status).toBe(400);
    expect((await request(app).post(`/api/listings/${id}/image`).set(v.auth).send({ data: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' })).status).toBe(400);
    expect((await request(app).post(`/api/listings/${id}/image`).set(v.auth).send({ data: 'hello' })).status).toBe(400);
  });
  test('only the owning vendor can change a listing photo', async () => {
    const { id } = await approvedVendor('Owner Vendor');
    const rival = await register('Rival Photo', { role: 'vendor', business_name: 'Rival Ltd' });
    expect((await request(app).post(`/api/listings/${id}/image`).set(rival.auth).send({ data: PNG })).status).toBe(404);
    const traveller = await register('Just A Traveller');
    expect((await request(app).post(`/api/listings/${id}/image`).set(traveller.auth).send({ data: PNG })).status).toBe(403);
  });
  test('a vendor can remove the photo again', async () => {
    const { v, id } = await approvedVendor('Remove Vendor');
    await request(app).post(`/api/listings/${id}/image`).set(v.auth).send({ data: PNG });
    expect((await request(app).delete(`/api/listings/${id}/image`).set(v.auth)).status).toBe(200);
    expect((await request(app).get('/api/listings')).body.listings.find((l) => l.listing_id === id).image_path).toBeNull();
  });
  test('the itinerary carries the listing photo so the trip can show it', async () => {
    const { v, id } = await approvedVendor('Itinerary Vendor');
    const up = await request(app).post(`/api/listings/${id}/image`).set(v.auth).send({ data: PNG });
    const org = await register('Photo Organiser');
    const { tripId } = await groupTrip(org);
    await request(app).post(`/api/trips/${tripId}/itinerary`).set(org.auth).send({ listing_id: id, start_at: days(30, 11), end_at: days(31, 7) });
    const it = (await request(app).get(`/api/trips/${tripId}/itinerary`).set(org.auth)).body.items[0];
    expect(it.image_path).toBe(up.body.image_path);
  });
});

describe('Notifications and health', () => {
  test('deposit confirmations appear as notifications and can be marked read', async () => {
    const u = await register('Notify User');
    const t = await request(app).post('/api/trips').set(u.auth).send({ title: 'Solo', destination: 'Diani', departure_at: days(40) });
    await addFlatItem(u, t.body.trip_id, 3000);
    await pay(u, t.body.trip_id, 1000);
    const n = await request(app).get('/api/notifications').set(u.auth);
    expect(n.body.unread).toBeGreaterThan(0);
    await request(app).post('/api/notifications/read').set(u.auth);
    expect((await request(app).get('/api/notifications').set(u.auth)).body.unread).toBe(0);
  });
  test('health check reports the M-Pesa mode', async () => {
    const r = await request(app).get('/api/health');
    expect(r.body).toMatchObject({ ok: true, mpesa_mode: 'simulate' });
  });
});
