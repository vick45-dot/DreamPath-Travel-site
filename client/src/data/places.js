import { PHOTOS } from './photos.js';

/**
 * The places DreamPath knows about. `header` is the photo shown on trip headers and cards, `gallery` the extra
 * photos shown on the place page. Text is short and cautious on purpose; check it before you publish.
 * Coordinates are approximate and only used to find nearby listings and to centre trips on the map.
 */
export const PLACES = {
  nakuru: {
    name: 'Lake Nakuru National Park', short: 'Lake Nakuru', region: 'Nakuru County', lat: -0.3667, lng: 36.0833,
    header: 'nakuru', gallery: ['nakuru-flamingos', 'nakuru-wildlife'],
    note: 'Pelicans in flight, buffalo on the shore',
    blurb: 'A Rift Valley soda lake just south of Nakuru town. Pelicans, flamingos (their numbers change with the seasons), buffalo, giraffe and rhino are the draw, and the park is small enough for a day trip.',
    known: ['Pelicans and flamingos', 'Buffalo', 'Rhino', 'Giraffe'],
  },
  hellsgate: {
    name: 'Hell\u2019s Gate National Park', short: 'Hell\u2019s Gate', region: 'Near Lake Naivasha, Nakuru County', lat: -0.9, lng: 36.317,
    header: 'hellsgate', gallery: ['hellsgate-bike', 'hellsgate-valley', 'hellsgate-gorge', 'hellsgate-giraffes', 'hellsgate-hiker', 'hellsgate-landscape'],
    note: 'Volcanic cliffs and grazing zebra',
    blurb: 'A park of red cliffs and a narrow gorge beside Lake Naivasha, where you can cycle or walk among zebra, giraffe and buffalo. The gorge walk is best done with a guide.',
    known: ['Cycling', 'Gorge walk', 'Red cliffs', 'Zebra and giraffe'],
  },
  menengai: {
    name: 'Menengai Crater', short: 'Menengai', region: 'Nakuru County', lat: -0.2, lng: 36.07,
    header: 'menengai', gallery: ['menengai-escarpment'],
    note: 'A giant volcanic crater, seen from above',
    blurb: 'A huge volcanic crater above Nakuru town. Most people come for the view over the Rift Valley, or walk part of the rim in the morning when the air is clear.',
    known: ['Crater viewpoint', 'Rim walks', 'Morning views'],
  },
  naivasha: {
    name: 'Lake Naivasha', short: 'Lake Naivasha', region: 'Nakuru County', lat: -0.7716, lng: 36.3636,
    header: 'naivasha', gallery: [],
    note: 'Acacia shoreline and a mountain across the water',
    blurb: 'A freshwater Rift Valley lake with boat trips, birdlife and lakeside camps.',
    known: ['Boat trips', 'Birdlife', 'Lakeside camps'],
  },
  mara: {
    name: 'Maasai Mara', short: 'Maasai Mara', region: 'Narok County', lat: -1.4061, lng: 35.1,
    header: 'mara', gallery: ['mara-lions', 'mara-crossing', 'mara-balloons', 'mara-wildebeest'],
    note: 'Vast herds of wildebeest on open plains',
    blurb: 'Kenya\u2019s best-known game reserve, famous for big cats and for the wildebeest migration, which usually crosses the Mara River between July and October.',
    known: ['Big cats', 'Wildebeest migration', 'Balloon safaris'],
  },
  kenya: {
    name: 'Mount Kenya', short: 'Mount Kenya', region: 'Central Kenya', lat: -0.1521, lng: 37.3084,
    header: 'kenya', gallery: ['kenya-nelion', 'kenya-shipton', 'kenya-trek'],
    note: 'Rocky peaks and giant lobelia on the high slopes',
    blurb: 'Kenya\u2019s highest mountain and a trekking destination. Routes range from day walks on the lower slopes to multi-day climbs towards the main peaks, with giant lobelia and groundsel on the moorland.',
    known: ['Trekking', 'Giant lobelia', 'Mountain huts'],
  },
  diani: {
    name: 'Diani Beach', short: 'Diani', region: 'Kwale County, south coast', lat: -4.2797, lng: 39.5947,
    header: 'diani', gallery: ['diani-aerial', 'diani-boat', 'diani-cottage'],
    note: 'White sand and a grove of palms',
    blurb: 'A long white-sand beach on the south coast, south of Mombasa, with palm groves and warm, clear water.',
    known: ['White sand', 'Palm groves', 'Swimming'],
  },
  lamu: {
    name: 'Lamu', short: 'Lamu', region: 'Lamu County, north coast', lat: -2.2717, lng: 40.902,
    header: 'lamu', gallery: ['lamu-shela'],
    note: 'Sun breaking through over old-town rooftops',
    blurb: 'An island town on the north coast where the old streets are too narrow for cars. Dhows, donkeys and Swahili architecture help make Lamu Old Town a UNESCO World Heritage Site.',
    known: ['Old town', 'Dhows', 'Swahili architecture'],
  },
  amboseli: {
    name: 'Amboseli National Park', short: 'Amboseli', region: 'Kajiado County', lat: -2.6527, lng: 37.2606,
    header: 'amboseli-zebras', gallery: ['amboseli-elephants'],
    note: 'Zebras grazing beneath Mount Kilimanjaro',
    blurb: 'Known for its big elephant herds and for views of Mount Kilimanjaro, which rises just across the border in Tanzania. The mountain is often hidden in cloud by midday, so early mornings are best.',
    known: ['Elephants', 'Kilimanjaro views', 'Zebra and wildebeest'],
  },
  taita: {
    name: 'Taita Hills and Tsavo', short: 'Taita Hills', region: 'Taita-Taveta County', lat: -3.4, lng: 38.35,
    header: 'taita-lodge', gallery: ['taita-dusk'],
    note: 'A lodge on stilts above a waterhole',
    blurb: 'Dry bush country in south-east Kenya, close to Tsavo. Some lodges here are built around waterholes, so elephants and zebra come to drink right below the rooms.',
    known: ['Waterhole lodges', 'Elephants', 'Tsavo region'],
  },
  samburu: {
    name: 'Samburu', short: 'Samburu', region: 'Samburu County, northern Kenya', lat: 0.57, lng: 37.55,
    header: 'samburu-river', gallery: [],
    note: 'A lodge pool above a bend in the river',
    blurb: 'A dry northern reserve along the Ewaso Nyiro river. Wildlife gathers at the river, and species such as the Grevy\u2019s zebra and the reticulated giraffe live here but not in most southern parks.',
    known: ['River wildlife', 'Northern species', 'Lodges by the river'],
  },
};

for (const [key, p] of Object.entries(PLACES)) p.key = key;

const norm = (s) => String(s || '').toLowerCase().replace(/[\u2018\u2019]/g, "'");

/** Which known place does a piece of text (a destination or a listing name) refer to? */
export function placeKeyFor(text) {
  const t = norm(text);
  if (/nakuru/.test(t)) return 'nakuru';
  if (/hell'?s gate/.test(t)) return 'hellsgate';
  if (/menengai/.test(t)) return 'menengai';
  if (/naivasha/.test(t)) return 'naivasha';
  if (/\bmara\b/.test(t)) return 'mara';
  if (/(mount|mt\.?)\s*kenya/.test(t)) return 'kenya';
  if (/diani/.test(t)) return 'diani';
  if (/lamu|shela/.test(t)) return 'lamu';
  if (/amboseli/.test(t)) return 'amboseli';
  if (/taita|tsavo|salt lick/.test(t)) return 'taita';
  if (/samburu/.test(t)) return 'samburu';
  return null;
}

export const placePhoto = (key) => (key && PLACES[key] ? PHOTOS[PLACES[key].header] : null);
export const photoForDestination = (text) => placePhoto(placeKeyFor(text));

const word = (t, ...w) => new RegExp(`\\b(${w.join('|')})\\b`).test(t);

/** What kind of thing is this listing? Used to pick a matching example photo. */
export function listingKind({ type, name = '' }) {
  const t = norm(name);
  if (type === 'stay') {
    if (/camp|tent|glamp/.test(t)) return 'camp';
    if (/cottage|banda|chalet|villa|house/.test(t)) return 'cottage';
    if (/dorm|bunk|hostel|shared/.test(t)) return 'dorm';
    return 'room';
  }
  if (type === 'transport') return word(t, 'coach', 'bus', 'minibus', 'train', 'sgr') ? 'coach' : 'van';
  if (type === 'activity') {
    if (/bike|cycl/.test(t)) return 'bike';
    if (/hike|walk|climb|trek/.test(t)) return 'hike';
    return 'safari';
  }
  return 'other';
}

/** Example photos for listings with no photo of their own, by kind. They are shown labelled "Example photo". */
export const EXAMPLES = {
  safari: ['mara-lions', 'safari-cheetah', 'safari-elephants', 'safari-shoulder', 'safari-giraffe', 'mara-balloons'],
  van: ['van-flexivel', 'van-plate', 'van-pair'],
  coach: ['minibus-fleet'],
  room: ['room-serena-wood', 'room-serena-bed', 'room-sopa'],
  camp: ['camp-suite', 'camp-tent-a', 'camp-tent-b'],
  cottage: ['cottage-garden', 'cottage-aerial'],
  hike: ['kenya-trek', 'menengai-escarpment', 'hellsgate-hiker'],
  bike: ['hellsgate-bike'],
  dorm: [],
};

/** Name keywords that point to a specific example photo. Checked before the general pool. */
const KEYWORD_PHOTOS = {
  van: [[/pop-?up|roof|land ?cruiser/, 'van-flexivel'], [/seater|hiace|van with driver/, 'van-pair']],
  room: [[/twin|double/, 'room-serena-bed'], [/suite|wood/, 'room-serena-wood']],
};

/**
 * The photo id to show for a listing (or itinerary item) that the vendor has not given a photo.
 * 1. A photo of that kind from the place the listing is in (a bike ride at Hell's Gate gets the Hell's Gate cyclist).
 * 2. A photo chosen by a keyword in the name (a "pop-up roof" van gets the pop-up roof photo).
 * 3. An example for its kind. Otherwise there is no photo and the site shows a plain tile.
 */
export function exampleIdForListing(l) {
  const kind = listingKind(l);
  const n = Math.abs(Number(l.listing_id) || 0);
  const key = placeKeyFor(`${l.name} ${l.town || ''}`);
  if (key) {
    const ids = [PLACES[key].header, ...PLACES[key].gallery].filter((id) => PHOTOS[id] && PHOTOS[id].tags.includes(kind));
    if (ids.length) return ids[n % ids.length];
  }
  const name = norm(l.name);
  for (const [re, id] of KEYWORD_PHOTOS[kind] || []) if (re.test(name) && PHOTOS[id]) return id;
  const pool = (EXAMPLES[kind] || []).filter((id) => PHOTOS[id]);
  return pool.length ? pool[n % pool.length] : null;
}

/** Which place and role does each photo play? Used by the credits page. */
export function photoUsage() {
  const usage = {};
  for (const p of Object.values(PLACES)) {
    usage[p.header] = `Header photo for ${p.name}`;
    p.gallery.forEach((id) => { usage[id] = `Gallery photo for ${p.name}`; });
  }
  for (const [kind, ids] of Object.entries(EXAMPLES)) {
    ids.forEach((id) => { usage[id] = usage[id] ? `${usage[id]}; example for ${kind} listings` : `Example photo for ${kind} listings`; });
  }
  return usage;
}
