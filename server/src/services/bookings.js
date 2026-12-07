const realtime = require('../lib/realtime');
const { withTx } = require('../db/pool');
const { HttpError } = require('../lib/errors');
const { lineTotal } = require('../lib/quota');
const { notify, systemMessage } = require('./notify');
const trips = require('./trips');

const kes = (n) => `KES ${n.toLocaleString('en-KE')}`;

/** Lock in a fully funded trip: ask each vendor to confirm. */
async function lockTrip(tripId, user) {
  const out = await withTx(async (db) => {
    await db.query('SELECT 1 FROM trips WHERE trip_id=$1 FOR UPDATE', [tripId]);
    const trip = await trips.getTrip(db, tripId);
    if (trip.manager_id !== user.user_id) throw new HttpError(403, 'Only the trip organiser can lock in bookings');
    if (trip.status !== 'saving') throw new HttpError(409, 'This trip is already locked or cancelled');
    const s = await trips.summarize(db, trip);
    if (!s.items.length) throw new HttpError(400, 'Add at least one item to the itinerary first');
    if (!s.all_paid) throw new HttpError(409, 'Every active member must pay their full share before you can lock in');
    const created = [];
    for (const item of s.items.filter((i) => i.listing_id)) {
      const listing = (await db.query('SELECT vendor_id FROM vendor_listings WHERE listing_id=$1', [item.listing_id])).rows[0];
      const amount = lineTotal(item, s.n);
      const b = (await db.query(
        `INSERT INTO bookings (trip_id, item_id, listing_id, vendor_id, amount) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [tripId, item.item_id, item.listing_id, listing.vendor_id, amount]
      )).rows[0];
      await notify(db, {
        userId: listing.vendor_id, tripId, kind: 'booking_request',
        body: `New booking request: ${item.title} for ${s.n} people on ${trip.title} (${kes(amount)}).`,
        dedupeKey: `booking_request:${b.booking_id}`,
      });
      created.push(b);
    }
    await db.query(`UPDATE trips SET status='locked' WHERE trip_id=$1`, [tripId]);
    await systemMessage(db, trip.group_id, `Bookings are locked in. ${created.length} vendor request${created.length === 1 ? '' : 's'} sent.`);
    return { tripId, bookings: created };
  });
  realtime.toTrip(tripId, 'trip');
  realtime.toTrip(tripId, 'message');
  return out;
}

/** A vendor confirms or declines a booking request that belongs to them. */
async function respond(bookingId, vendorId, decision) {
  const out = await withTx(async (db) => {
    const b = (await db.query('SELECT * FROM bookings WHERE booking_id=$1 FOR UPDATE', [bookingId])).rows[0];
    if (!b || b.vendor_id !== vendorId) throw new HttpError(404, 'Booking not found');
    if (b.status !== 'requested') throw new HttpError(409, `This booking was already ${b.status}`);
    const trip = await trips.getTrip(db, b.trip_id);
    const item = (await db.query('SELECT title FROM itinerary_items WHERE item_id=$1', [b.item_id])).rows[0];
    if (decision === 'confirm') {
      const s = await trips.summarize(db, trip);
      if (s.balance < b.amount) throw new HttpError(409, 'The trip does not hold enough funds for this booking');
      await db.query(`UPDATE bookings SET status='confirmed', responded_at=now() WHERE booking_id=$1`, [bookingId]);
      await db.query(
        `INSERT INTO transactions (trip_id, user_id, type, amount, note) VALUES ($1, NULL, 'booking_payment', $2, $3)`,
        [b.trip_id, -b.amount, `Booked: ${item.title}`]
      );
      await systemMessage(db, trip.group_id, `${item.title} was confirmed by the vendor.`);
      await notify(db, { userId: trip.manager_id, tripId: b.trip_id, kind: 'booking_confirmed', body: `${item.title} was confirmed for ${trip.title}.`, dedupeKey: `booking_confirmed:${bookingId}` });
    } else {
      await db.query(`UPDATE bookings SET status='declined', responded_at=now() WHERE booking_id=$1`, [bookingId]);
      await systemMessage(db, trip.group_id, `${item.title} was declined by the vendor. Pick another option.`);
      await notify(db, { userId: trip.manager_id, tripId: b.trip_id, kind: 'booking_declined', body: `${item.title} was declined for ${trip.title}. Choose another vendor.`, dedupeKey: `booking_declined:${bookingId}` });
    }
    return { tripId: b.trip_id };
  });
  realtime.toTrip(out.tripId, 'trip');
  realtime.toTrip(out.tripId, 'ledger');
  realtime.toTrip(out.tripId, 'message');
  return out;
}

module.exports = { lockTrip, respond };
