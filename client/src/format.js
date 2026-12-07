const TZ = 'Africa/Nairobi';

export const kes = (n) => `KES ${Number(n || 0).toLocaleString('en-KE')}`;
export const initial = (name = '?') => name.trim().charAt(0).toUpperCase();
export const hue = (id) => `h${Math.abs(Number(id) || 0) % 5}`;

const fmt = (opts) => new Intl.DateTimeFormat('en-KE', { timeZone: TZ, ...opts });
const dayFmt = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const shortFmt = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const timeFmt = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
const stampFmt = fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

export const dayLabel = (d) => dayFmt.format(new Date(d));
export const shortDate = (d) => shortFmt.format(new Date(d));
export const timeOf = (d) => timeFmt.format(new Date(d));
export const stamp = (d) => stampFmt.format(new Date(d));
export const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
export const departureLabel = (d) => `${shortDate(d)}, ${timeOf(d)}`;

export function timeLeft(to, now = Date.now()) {
  const ms = Math.max(0, new Date(to).getTime() - now);
  const mins = Math.floor(ms / 60000);
  return { done: ms === 0, days: Math.floor(mins / 1440), hours: Math.floor((mins % 1440) / 60), minutes: mins % 60 };
}

export function relativeDays(to) {
  const { days, hours, done } = timeLeft(to);
  if (done) return 'departed';
  if (days === 0) return hours <= 1 ? 'within the hour' : `in ${hours} hours`;
  return days === 1 ? 'tomorrow' : `in ${days} days`;
}

export function dueIn(to) {
  const { days, hours, done } = timeLeft(to);
  if (done) return 'passed';
  if (days >= 1) return `${days} day${days === 1 ? '' : 's'}`;
  return `${Math.max(1, hours)} hour${hours === 1 ? '' : 's'}`;
}

/** Value for <input type="datetime-local"> from a Date. */
export function toLocalInput(d) {
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
}
export const fromLocalInput = (v) => new Date(v).toISOString();
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function duration(min) {
  const h = Math.floor(min / 60); const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
