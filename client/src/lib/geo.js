/** Straight-line distance in kilometres between two points (haversine). */
export function km(a, b) {
  const R = 6371; const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r; const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Minutes to drive a distance at the same 40 km/h average the server uses when it can't ask a routing service. */
export const driveMinutes = (distKm) => Math.round((distKm / 40) * 60);

export function hm(mins) {
  const h = Math.floor(mins / 60); const m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')} min` : `${h} h`;
}
