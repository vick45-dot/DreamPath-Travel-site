const config = require('../config');

const EARTH_RADIUS_KM = 6371;
const AVG_SPEED_KMH = 40;
const TRANSIT_ALLOWANCE_MIN = 30;
const NAIROBI_TZ = 'Africa/Nairobi';

const toRad = (d) => (d * Math.PI) / 180;

/** Haversine great-circle distance in km between {latitude, longitude} points. */
function haversineKm(a, b) {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

const estimateMinutes = (km) => Math.ceil((km / AVG_SPEED_KMH) * 60);

const cache = new Map();
const keyOf = (a, b) => [a, b].map((p) => `${p.latitude.toFixed(4)},${p.longitude.toFixed(4)}`).join('>');

/** Road route from OSRM when reachable, otherwise a straight-line estimate at 40 km/h. */
async function routeLeg(a, b) {
  const key = keyOf(a, b);
  if (cache.has(key)) return cache.get(key);
  let leg = null;
  if (config.osrm.enabled) {
    try {
      const url = `${config.osrm.url}/route/v1/driving/${a.longitude},${a.latitude};${b.longitude},${b.latitude}?overview=full&geometries=geojson`;
      const res = await fetch(url, { signal: AbortSignal.timeout(config.osrm.timeoutMs) });
      const data = await res.json();
      const route = data.routes && data.routes[0];
      if (route) {
        leg = {
          distance_km: Math.round((route.distance / 1000) * 10) / 10,
          minutes: Math.ceil(route.duration / 60),
          method: 'osrm',
          geometry: route.geometry,
        };
      }
    } catch (_) { /* fall through to the estimate */ }
  }
  if (!leg) {
    const km = haversineKm(a, b);
    leg = { distance_km: Math.round(km * 10) / 10, minutes: estimateMinutes(km), method: 'estimate', geometry: null };
  }
  if (cache.size > 500) cache.clear();
  cache.set(key, leg);
  return leg;
}

const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: NAIROBI_TZ });
const hasCoords = (it) => it.latitude != null && it.longitude != null;

function humanDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * Walk consecutive itinerary items and return a leg for each pair that has coordinates.
 * A leg is "checked" (can raise a warning) only when both items fall on the same day and
 * neither is a stay. A warning is raised when the gap is below travel time + 30 minutes.
 */
async function analyseItinerary(items) {
  const sorted = [...items].sort((x, y) => new Date(x.start_at) - new Date(y.start_at));
  const pairs = [];
  for (let i = 1; i < sorted.length; i++) {
    const from = sorted[i - 1];
    const to = sorted[i];
    if (hasCoords(from) && hasCoords(to)) pairs.push([from, to]);
  }
  const routed = await Promise.all(pairs.map(([from, to]) => routeLeg(from, to)));
  const legs = pairs.map(([from, to], i) => {
    const route = routed[i];
    const gap = Math.floor((new Date(to.start_at) - new Date(from.end_at)) / 60000);
    const checked =
      dayKey(from.start_at) === dayKey(to.start_at) && from.type !== 'stay' && to.type !== 'stay';
    let status = 'ok';
    let message = null;
    if (checked) {
      if (gap < 0) {
        status = 'overlap';
        message = `${to.title} starts before ${from.title} ends.`;
      } else if (gap < route.minutes + TRANSIT_ALLOWANCE_MIN) {
        status = 'tight';
        message = `Only ${humanDuration(gap)} between ${from.title} and ${to.title}, but the trip takes about ${humanDuration(route.minutes)} plus a 30 min allowance.`;
      }
    }
    return { from_item_id: from.item_id, to_item_id: to.item_id, gap_minutes: gap, checked, status, message, ...route };
  });
  return { legs, warnings: legs.filter((l) => l.status !== 'ok') };
}

module.exports = { haversineKm, estimateMinutes, routeLeg, analyseItinerary, humanDuration, TRANSIT_ALLOWANCE_MIN };
