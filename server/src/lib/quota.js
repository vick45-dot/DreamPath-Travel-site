/**
 * Cost and quota maths. All amounts are whole shillings and all arithmetic is done in
 * integers so that a 10% buffer on KES 60,000 shared by 12 people is exactly 5,500.
 *
 *   T = sum of flat items + (sum of per-person items) x n
 *   q = ceil( T x (100 + b) / (100 x n) )      where n = active members, b = buffer percent
 */
function lineBase(item) {
  return item.unit_price * item.quantity;
}

function tripTotal(items, n) {
  let flat = 0;
  let perPerson = 0;
  for (const it of items) {
    if (it.price_basis === 'per_person') perPerson += lineBase(it);
    else flat += lineBase(it);
  }
  return flat + perPerson * n;
}

function quota(items, n, bufferPercent) {
  if (n <= 0) return 0;
  const total = tripTotal(items, n);
  return Math.ceil((total * (100 + bufferPercent)) / (100 * n));
}

/** What one itinerary line costs the whole group at group size n (before buffer). */
function lineTotal(item, n) {
  return item.price_basis === 'per_person' ? lineBase(item) * n : lineBase(item);
}

module.exports = { tripTotal, quota, lineTotal };
