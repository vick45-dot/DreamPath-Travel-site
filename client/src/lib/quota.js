/**
 * The same sharing rule the server uses (server/src/lib/quota.js), so the landing-page demo gives the real answer.
 *   T = flat costs + (per-person costs x n)
 *   q = ceil( T x (100 + b) / (100 x n) )      n = people still in, b = safety buffer percent
 * All amounts are whole shillings and the arithmetic stays in integers.
 */
export function share(flat, perPerson, n, bufferPercent) {
  if (n <= 0) return 0;
  const total = flat + perPerson * n;
  return Math.ceil((total * (100 + bufferPercent)) / (100 * n));
}
