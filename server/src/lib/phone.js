/** Normalise Kenyan mobile numbers to 2547XXXXXXXX / 2541XXXXXXXX, or return null. */
function normalizePhone(input) {
  if (typeof input !== 'string') return null;
  const cleaned = input.replace(/[\s-]/g, '');
  const m = cleaned.match(/^(?:\+?254|0)([17]\d{8})$/);
  return m ? `254${m[1]}` : null;
}
module.exports = { normalizePhone };
