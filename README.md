# DreamPath Travel

A web app that lets people **save for a trip together through M-Pesa**. Individuals or groups set a travel goal, pay into it in instalments, plan an itinerary on a map, and book stays, transport and activities from local vendors.

What makes it different from WhatsApp plus M-Pesa:

- **Commitment deposit.** Every group member pays a deposit by a deadline. Anyone who doesn't is removed automatically and refunded whatever they paid. The rest of the group's shares are recalculated.
- **Share re-balancing.** Everyone's share is always calculated from the current number of members: `q = ceil(T x (100 + b) / (100 x n))`.
- **Append-only ledger.** Every deposit, refund and booking is recorded once, visible to the whole group, and cannot be edited or deleted. The database enforces this with a trigger.
- **Itinerary map with timing checks.** Stops appear on a map. If two activities are too close together for the travel time between them (plus a 30 minute allowance), the app warns you.
- **Safety buffer.** An optional 0 to 10 percent is added to the budget so price rises don't leave the group short.

- **Real photographs only.** There are no drawings or generated images on the site. Places, stays, vehicles and activities all show photographs. Where there is no photo, a plain "No photo yet" tile is shown.
- **A Places section.** Eleven places, each with a header photo, a short description, a photo gallery with a full-size viewer, and the stays, rides and activities nearby. "Plan a trip here" starts a trip for that place.
- **Photo credits page** at `/credits`, listing every photo with its source and licence status.
- **Vendor photos.** Vendors upload photos of their own places and vehicles, which replace the example photos.
- **An interactive landing page.** Logged-out visitors get a 3D landscape where the savings trail winds across contour terrain and the camera flies along it as you scroll, with animated headlines, a scrolling place-name strip, two rows of photos that keep moving in opposite directions (hover or press Pause to stop them) and a custom cursor.

Stack: React 18 + Vite, Node 20+ with Express, PostgreSQL 14+, Socket.IO, Leaflet with OpenStreetMap, OSRM for road routing, Safaricom Daraja for M-Pesa.

## Run it on your computer

You need **Node.js 20 or newer** and **PostgreSQL 14 or newer**.

**1. Create the databases** (in `psql` or pgAdmin):

```sql
CREATE USER dreampath WITH PASSWORD 'dreampath';
CREATE DATABASE dreampath OWNER dreampath;
CREATE DATABASE dreampath_test OWNER dreampath;
```

**2. Install and configure**

```bash
npm run setup
cp server/.env.example server/.env      # on Windows: copy server\.env.example server\.env
npm run seed                             # creates the demo accounts and a demo trip
```

**3. Start it** (two terminals):

```bash
npm run dev:server     # API on http://localhost:4000
npm run dev:client     # app on http://localhost:5173  <- open this one
```

Or as a single process, the way a deployment runs it: `npm run build` then `npm start`, and open http://localhost:4000.

Open the site while logged out to see the landing page. It is also always available at `/welcome`.

## Demo accounts

All use the password **`DreamPath#2026`**. The sign-in screen has one-tap buttons for them while `DEMO_MODE=true`.

| Email | Role | What to show |
|---|---|---|
| amina@dreampath.test | Traveller, organiser of the demo group trip | Trail, itinerary, map, group, payments, lock-in |
| brian@dreampath.test | Traveller, member and a solo saver | Member view, solo trip |
| lodge@dreampath.test | Vendor (approved) | Listings and booking requests |
| newvendor@dreampath.test | Vendor (pending) | Hidden until the admin approves |
| admin@dreampath.test | Administrator | Approve vendors, run deadline checks |

Reset the demo data at any time with `npm run seed:reset`.

## A five-minute demo script

1. **Sign in as Amina.** The trail shows the group's savings. Open the trip: the itinerary, the map and a timing warning between the game drive and Menengai Crater.
2. **Pay a deposit.** Tap "Add to savings", send the prompt, and watch the payment confirm and the trail move. In simulate mode the payment confirms by itself after a few seconds.
3. **Group tab.** Show who has paid, the invite link and the WhatsApp button. Open the invite link in a private window, create an account and join. Everyone's share drops.
4. **Show the rule.** The demo deadline is 3 days away. As admin, you can't wait that long, so in a terminal run:
   `psql postgresql://dreampath:dreampath@localhost:5432/dreampath -c "update group_accounts set deposit_deadline = now() - interval '1 minute'"` then sign in as admin and press **Run deadline checks now**. Unpaid members are removed, refunded, and the group chat explains what changed.
5. **Lock in.** Have the remaining members pay in full, then Amina can lock in. Sign in as the lodge vendor to confirm the booking and see it appear in the ledger.

## M-Pesa

`MPESA_MODE=simulate` (the default) never contacts Safaricom. Prompts confirm automatically after `MPESA_SIMULATE_DELAY_MS` and no money moves. In simulate mode the number **0700000000 always declines**, so you can show a failed payment.

To use the **Daraja sandbox** (`MPESA_MODE=daraja`):

1. Create an app at developer.safaricom.co.ke and copy the consumer key and secret.
2. Put the sandbox shortcode (174379) and its passkey in `server/.env`.
3. Safaricom must reach your callback, so the API needs a public HTTPS address. Locally, run `ngrok http 4000` and set `MPESA_CALLBACK_BASE` to the ngrok address. Choose your own long random `MPESA_CALLBACK_SECRET`; it is part of the callback URL.
4. Refunds use B2C. Set `MPESA_INITIATOR_NAME`, `MPESA_INITIATOR_PASSWORD` and download the sandbox certificate to `MPESA_CERT_PATH`.

> The Daraja code follows Safaricom's documented request and callback formats, and the parsing is unit tested with sample payloads. It has **not** been run against the live sandbox by the author of this code, so expect to debug the first real call.

## Tests

```bash
npm test
```

59 tests (27 unit, 32 integration) run against the real `dreampath_test` database. A saved run is in `docs/TEST_RESULTS.txt`. They cover the quota maths, the transit warning, payment idempotency, pruning and refunds, the immutable ledger, lock-in, vendor approval, access control and photo uploads (including rejecting files that only pretend to be images).

## Where things live

```
server/src/lib/quota.js        cost and share maths (integer arithmetic)
server/src/lib/geo.js          Haversine, OSRM routing, transit warnings
server/src/lib/mpesa.js        Daraja STK Push and B2C, plus the simulator
server/src/services/jobs.js    deadline pruning, reminders, refund retries
server/src/services/payments.js  deposits, refunds, exactly-once ledger entries
server/src/db/schema.sql       tables, constraints and the append-only trigger
client/src/pages/Trip.jsx      the trip screen (plan, group, payments)
client/src/components/Trail.jsx  the savings trail
client/src/data/places.js       the places and the rules that choose a photo
client/src/components/Photo.jsx  photo components (real photo or a plain tile)
client/public/photos/           the photographs
tools/process_photos.py         turns supplied photos into the site's files
client/src/pages/Landing.jsx   the landing page (a photo, then a scroll story)
client/src/landing/            the story, the distance journey, the deadline demo and the route map
server/src/services/images.js  photo upload checks and storage
docs/screenshots/              screenshots of the finished screens
docs/CHAPTER4_GUIDE.md         how to turn this into Chapter Four
```

## Deploying

The API keeps long-lived connections (Socket.IO) and runs a background job, so it needs a normal Node host such as Render or Railway, not a static or serverless host. One service is enough, because the server also serves the built site. `render.yaml` describes it, and **[DEPLOY.md](DEPLOY.md)** has the step-by-step for GitHub, a free Neon database and Render. The server creates its own tables on first start. For any other host, use build command `npm run setup && npm run build`, start command `npm start`, and set `DATABASE_URL`, a long random `JWT_SECRET` and `NODE_ENV=production`.

## Interactive parts

- **Landing page:** it opens on a full-screen photograph, then tells the deposit-deadline story as you scroll (`RuleStory.jsx`: six friends, who has really paid, and what changes at the deadline); "Now change the numbers", a live demo that uses the same sharing maths as the server (`client/src/lib/quota.js`); "Scroll to leave Nakuru" (`Journey.jsx`), where scrolling drives the distance counter through each place at its real distance from Nakuru; and "Plan the drive", a map of Kenya where you press places to build a route and see the distance and driving time (`RouteMap.jsx`). The outline of Kenya is real country-shape data from Natural Earth, projected once into `client/src/data/kenya.js`. Distances are straight-line; the drive time assumes 40 km/h, and the page says real roads are longer.
- **Inside the app:** quick search with Ctrl+K (Cmd+K on a Mac, or press `/`), which jumps to your trips, places and pages; and a burst of confetti when a payment lands or bookings are locked in.
- All of it respects "reduce motion", works with a keyboard, and uses only the real photos.

## Photos

**Where they live.** `client/public/photos/` holds the web-sized files. Each photo has a full-size file (`nakuru.jpg`) and, when it is wider than 800 pixels, a lighter copy for cards (`nakuru-800.jpg`).

**How they got there.** `tools/process_photos.py` converts the supplied photos, shrinks any wider than 1600 pixels, splits two side-by-side collages, and writes `client/src/data/photos.js` (the list of photos, with descriptions, focal points and sources). Nothing is filtered, sharpened or upscaled. Run `python3 tools/process_photos.py <folder-with-your-photos>`, then `npm run build`.

**Which photo goes where.** `client/src/data/places.js` lists the places (header photo, gallery, description) and the rules that choose an example photo for a listing:
1. A photo of that kind from the place the listing is in (a bike ride at Hell's Gate gets the Hell's Gate cyclist).
2. A photo chosen by a keyword in the listing name (a "pop-up roof" van gets the pop-up roof photo).
3. An example photo for that kind of listing. Examples are labelled "Example photo".
4. Otherwise a plain "No photo yet" tile.
A vendor's own uploaded photo always wins and carries no label.

**Adding a place.** Add its photos to the list in `tools/process_photos.py`, add an entry to `PLACES` in `places.js` (name, region, map point, header, gallery, short text) and a line to `placeKeyFor`, run the script, then `npm run build`.

**Credit and licences.** The licence for each photo still needs confirming before the site is public. `docs/PHOTO_CREDITS.md` and `/credits` record the source of each. Run `node tools/make_credits.mjs` to rebuild the document after changing photos.

**Left out on purpose.** Photos with another site's watermark or licence notice, photos of people who have not agreed to appear, and photos whose place could not be confirmed.

**Demo listings.** After updating, run `npm run seed:listings` to add the new demo listings and rename the old ones without touching your trips, groups or payments. `npm run seed:reset` wipes everything and starts again.

## The landing page and older computers

The landing page uses no 3D or WebGL, so it works on any browser that runs the app. If the computer is set to reduce motion, the opening photo stays still, the story's fades are skipped and the text is readable straight away. The page keeps each photo at or below its real pixel width instead of stretching it, so a small photo shows as a print and only the large ones fill the screen.

## Known limits

- **No real money is moved to vendors.** Confirming a booking records a payment in the ledger; paying the vendor is out of scope.
- **Holding user money may need regulatory approval in Kenya.** Treat the live M-Pesa use as a prototype until you have checked with a licensed payment partner.
- Overpaid shares are not refunded automatically when the group grows and everyone's share falls.
- Custom stops you type in have no map pin. Marketplace listings do.
- Chat is plain text. Sessions use a token in browser storage, which is fine for a prototype but should move to secure cookies in production.
- Vendors and prices in the demo data are fictional.
- Vendor-uploaded photos are stored on the server's disk. On hosts that wipe the disk between deploys (for example Render's free tier) use a persistent disk or move uploads to cloud storage.
- The map uses OpenStreetMap's public tile server, which is fine for a prototype but has a usage policy. For heavy traffic, switch to a paid tile provider.
#   D r e a m P a t h - T r a v e l - s i t e  
 