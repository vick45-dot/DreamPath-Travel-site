/**
 * Demo data. Vendors and prices are fictional; coordinates are approximate real places around
 * Nakuru so the map looks right. Run with:  npm run seed
 */
const bcrypt = require('bcryptjs');
const { pool, withTx } = require('./pool');
const { migrate } = require('./migrate');

const PASSWORD = 'DreamPath#2026';
const DAY = 86400000;

const listings = [
  // vendor key, type, name, description, price, basis, town, lat, lng
  ['lodge', 'stay', 'Rift View Lodge: twin room (demo)', 'Breakfast included. Ten minutes from the Lake Nakuru main gate.', 3800, 'per_person', 'Nakuru', -0.3452, 36.0765],
  ['lodge', 'stay', 'Rift View Lodge: garden cottage (demo)', 'Thatched cottage for up to four, set in the lodge gardens. Hot showers.', 2800, 'per_person', 'Nakuru', -0.3452, 36.0765],
  ['lodge', 'stay', 'Naivasha tented camp (demo)', 'Canvas tents with proper beds, a short drive from Lake Naivasha.', 2500, 'per_person', 'Naivasha', -0.7716, 36.3636],
  ['shuttle', 'transport', '14-seater van with driver (demo)', 'Return trip from Nakuru town. Fuel included within the Nakuru and Naivasha circuit.', 24000, 'flat', 'Nakuru', -0.3031, 36.0800],
  ['shuttle', 'transport', 'Nairobi to Nakuru coach seat (demo)', 'Daily departures from Nairobi. Price per seat, one way.', 900, 'per_person', 'Nairobi', -1.2864, 36.8272],
  ['guides', 'activity', 'Lake Nakuru game drive (demo)', 'Four hour guided drive. Park entry is not included.', 3200, 'per_person', 'Lake Nakuru National Park', -0.3667, 36.0833],
  ['guides', 'activity', 'Menengai Crater sunrise hike (demo)', 'Guided rim walk with a trail breakfast.', 1500, 'per_person', 'Menengai Crater', -0.2000, 36.0700],
  ['guides', 'activity', 'Hell\'s Gate bike and gorge walk (demo)', 'Bike hire and a ranger-led walk through the gorge.', 2800, 'per_person', 'Hell\'s Gate National Park', -0.9000, 36.3170],
  ['guides', 'activity', 'Amboseli game drive (demo)', 'Half-day drive in search of elephant herds, with Mount Kilimanjaro on the horizon on clear days.', 6500, 'per_person', 'Amboseli National Park', -2.6527, 37.2606],
  ['guides', 'activity', 'Maasai Mara game drive (demo)', 'Full-day guided drive across the plains with a packed lunch. Park fees are not included.', 7500, 'per_person', 'Maasai Mara', -1.4061, 35.1000],
  ['guides', 'activity', 'Mount Kenya guided trek (demo)', 'Guided day trek on the lower slopes with a porter and a packed lunch.', 5500, 'per_person', 'Mount Kenya', -0.1521, 37.3084],
  ['lodge', 'stay', 'Diani beach cottage (demo)', 'Cottage a short walk from the sea. Breakfast included.', 4200, 'per_person', 'Diani', -4.2797, 39.5947],
  ['shuttle', 'transport', 'Pop-up roof safari van, 7 seats (demo)', 'Land Cruiser with a pop-up roof for game viewing. Driver-guide included.', 18000, 'flat', 'Nakuru', -0.3031, 36.0800],
];

// Older demo listings that were renamed to match the real photos. Used by --refresh-listings.
const RENAMED = {
  'Rift View Lodge: group dorm (demo)': 1,
  'Naivasha lakeside camp (demo)': 2,
};

/** Add the new demo listings and rename the old ones, without touching trips, groups or payments. */
async function refreshListings() {
  const vendorIds = {};
  for (const [key, email] of [['lodge', 'lodge@dreampath.test'], ['shuttle', 'shuttle@dreampath.test'], ['guides', 'guides@dreampath.test']]) {
    const r = await pool.query('SELECT user_id FROM users WHERE email=$1', [email]);
    if (!r.rowCount) { console.log(`Demo vendor ${email} is missing. Run "npm run seed:reset" instead.`); return; }
    vendorIds[key] = r.rows[0].user_id;
  }
  let renamed = 0; let added = 0;
  for (const [oldName, idx] of Object.entries(RENAMED)) {
    const [, type, name, desc, price, basis, town, lat, lng] = listings[idx];
    const r = await pool.query('UPDATE vendor_listings SET type=$2, name=$3, description=$4, price=$5, price_basis=$6, town=$7, latitude=$8, longitude=$9 WHERE name=$1', [oldName, type, name, desc, price, basis, town, lat, lng]);
    renamed += r.rowCount;
  }
  for (const [v, type, name, desc, price, basis, town, lat, lng] of listings) {
    const have = await pool.query('SELECT 1 FROM vendor_listings WHERE name=$1', [name]);
    if (have.rowCount) continue;
    await pool.query('INSERT INTO vendor_listings (vendor_id,type,name,description,price,price_basis,town,latitude,longitude) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [vendorIds[v], type, name, desc, price, basis, town, lat, lng]);
    added += 1;
  }
  console.log(`Listings refreshed: ${renamed} renamed, ${added} added. Trips, groups and payments were not touched.`);
}

async function seed() {
  await migrate();
  if (process.argv.includes('--refresh-listings')) { await refreshListings(); return; }
  if (process.argv.includes('--reset')) {
    await pool.query('TRUNCATE users, trips, vendor_listings, notifications, transactions RESTART IDENTITY CASCADE');
    console.log('Existing data cleared.');
  }
  const hash = await bcrypt.hash(PASSWORD, 10);
  const exists = (await pool.query(`SELECT 1 FROM users WHERE email='admin@dreampath.test'`)).rowCount;
  if (exists) { console.log('Demo data already present. Nothing to do.'); return; }

  await withTx(async (db) => {
    const mk = async (name, email, phone, role, vendorStatus = null, business = null) =>
      (await db.query(
        `INSERT INTO users (full_name,email,phone,password_hash,role,vendor_status,business_name) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING user_id`,
        [name, email, phone, hash, role, vendorStatus, business]
      )).rows[0].user_id;

    await mk('Site Admin', 'admin@dreampath.test', '254700000001', 'admin');
    const vendors = {
      lodge: await mk('Wanjiru Kamau', 'lodge@dreampath.test', '254711000001', 'vendor', 'approved', 'Rift View Lodge (demo)'),
      shuttle: await mk('Otieno Ochieng', 'shuttle@dreampath.test', '254711000002', 'vendor', 'approved', 'Nakuru Safari Shuttles (demo)'),
      guides: await mk('Kiprono Rotich', 'guides@dreampath.test', '254711000003', 'vendor', 'approved', 'Menengai Guides (demo)'),
    };
    await mk('Chebet Langat', 'newvendor@dreampath.test', '254711000004', 'vendor', 'pending', 'Elementaita Camp (demo)');
    const amina = await mk('Amina Wekesa', 'amina@dreampath.test', '254722000001', 'traveller');
    const brian = await mk('Brian Mwangi', 'brian@dreampath.test', '254722000002', 'traveller');
    const cynthia = await mk('Cynthia Njeri', 'cynthia@dreampath.test', '254722000003', 'traveller');
    const dennis = await mk('Dennis Kibet', 'dennis@dreampath.test', '254722000004', 'traveller');

    const ids = [];
    for (const [v, type, name, desc, price, basis, town, lat, lng] of listings) {
      ids.push((await db.query(
        `INSERT INTO vendor_listings (vendor_id,type,name,description,price,price_basis,town,latitude,longitude) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING listing_id`,
        [vendors[v], type, name, desc, price, basis, town, lat, lng]
      )).rows[0].listing_id);
    }

    // A group trip in progress, organised by Amina.
    const departure = new Date(Date.now() + 34 * DAY); departure.setUTCHours(4, 0, 0, 0);
    const deadline = new Date(Date.now() + 3 * DAY);
    const trip = (await db.query(
      `INSERT INTO trips (owner_id,title,destination,dest_lat,dest_lng,departure_at,buffer_percent) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING trip_id`,
      [amina, 'Lake Nakuru weekend', 'Lake Nakuru National Park', -0.3667, 36.0833, departure, 5]
    )).rows[0].trip_id;
    const group = (await db.query(
      `INSERT INTO group_accounts (trip_id,admin_id,invite_code,deposit_amount,deposit_deadline) VALUES ($1,$2,'DEMO2026',2000,$3) RETURNING group_id`,
      [trip, amina, deadline]
    )).rows[0].group_id;
    for (const [uid, status] of [[amina, 'committed'], [brian, 'committed'], [cynthia, 'joined'], [dennis, 'joined']]) {
      await db.query(`INSERT INTO group_members (group_id,user_id,status) VALUES ($1,$2,$3)`, [group, uid, status]);
    }
    const at = (dayOffset, h, m = 0) => { const d = new Date(departure.getTime() + dayOffset * DAY); d.setUTCHours(h - 3, m, 0, 0); return d; };
    const item = async (lid, idx, start, end, qty = 1) => {
      const [, type, name, , price, basis, , lat, lng] = listings[idx];
      await db.query(
        `INSERT INTO itinerary_items (trip_id,listing_id,title,type,latitude,longitude,start_at,end_at,quantity,unit_price,price_basis)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [trip, lid, name, type, lat, lng, start, end, qty, price, basis]
      );
    };
    await item(ids[3], 3, at(0, 7), at(0, 9));          // van
    await item(ids[0], 0, at(0, 14), at(2, 10), 2);     // two nights
    await item(ids[5], 5, at(1, 6), at(1, 10));         // game drive
    await item(ids[6], 6, at(1, 10, 30), at(1, 12, 0));   // Menengai: deliberately tight after the drive, so the timing warning shows
    const led = (uid, amount, ref, ago) => db.query(
      `INSERT INTO transactions (trip_id,user_id,type,amount,mpesa_ref,note,created_at) VALUES ($1,$2,'deposit',$3,$4,'M-Pesa deposit', now() - ($5 || ' hours')::interval)`,
      [trip, uid, amount, ref, String(ago)]
    );
    await led(amina, 9000, 'SEEDQ1AMINA01', 70); await led(amina, 4000, 'SEEDQ1AMINA02', 20);
    await led(brian, 2000, 'SEEDQ1BRIAN01', 50); await led(brian, 3500, 'SEEDQ1BRIAN02', 8);
    await db.query(`INSERT INTO group_messages (group_id,is_system,body,sent_at) VALUES ($1,TRUE,'Amina Wekesa created this trip. Share the invite link to bring people in.', now() - interval '3 days')`, [group]);
    await db.query(`INSERT INTO group_messages (group_id,user_id,body,sent_at) VALUES ($1,$2,'Van is booked for 7am from town. Deposit is KES 2,000 by Friday please.', now() - interval '2 days')`, [group, amina]);
    await db.query(`INSERT INTO group_messages (group_id,user_id,body,sent_at) VALUES ($1,$2,'Paid mine. Can we do Menengai before the game drive instead?', now() - interval '1 day')`, [group, brian]);

    // A small solo goal for Brian.
    const solo = new Date(Date.now() + 80 * DAY); solo.setUTCHours(5, 0, 0, 0);
    const soloTrip = (await db.query(
      `INSERT INTO trips (owner_id,title,destination,dest_lat,dest_lng,departure_at,buffer_percent) VALUES ($1,'Diani with the cousins','Diani Beach',-4.2797,39.5947,$2,10) RETURNING trip_id`,
      [brian, solo]
    )).rows[0].trip_id;
    await db.query(
      `INSERT INTO itinerary_items (trip_id,title,type,latitude,longitude,start_at,end_at,quantity,unit_price,price_basis)
       VALUES ($1,'Beach hostel (4 nights)','stay',-4.3,39.57,$2,$3,4,3000,'per_person')`,
      [soloTrip, new Date(solo.getTime() + 8 * 3600000), new Date(solo.getTime() + 4 * DAY)]
    );
    await db.query(`INSERT INTO transactions (trip_id,user_id,type,amount,mpesa_ref,note) VALUES ($1,$2,'deposit',5000,'SEEDQ1BRIAN03','M-Pesa deposit')`, [soloTrip, brian]);
  });
  console.log(`Demo data created. Every demo account uses the password ${PASSWORD}`);
}

module.exports = { seed, PASSWORD };

if (require.main === module) {
  seed().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
}
