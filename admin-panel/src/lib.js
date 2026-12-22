export const DAY = 864e5;
export const sod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
export const ts = (o) => new Date(o.createdAt).getTime();
export const live = (o) => o.status !== 'CANCELLED';
export const qty = (o) => sum(o.items, (l) => l.qty);
export const oid = (o) => '#DQ' + String(typeof o === 'object' ? o.id : o).padStart(4, '0');
export const pct = (a, b) => b ? Math.round((a - b) / b * 1000) / 10 : null;
export const subOf = (o) => sum(o.items, (l) => l.price * l.qty);
export const gstOf = (o) => Math.max(0, o.total + (o.discount || 0) - subOf(o));
export const STATUSES = ['NEW', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED'];
export const ACTIVE = ['NEW', 'ACCEPTED', 'PREPARING', 'READY'];
export const TONE = { NEW: 'info', ACCEPTED: 'info', PREPARING: 'warn', READY: 'ok', SERVED: 'brand', CANCELLED: 'err' };
export const kf = (v) => v >= 1e5 ? '₹' + (v / 1e5).toFixed(1).replace(/\.0$/, '') + 'L' : v >= 1000 ? '₹' + (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : '₹' + Math.round(v);
export const emoji = (n = '') => { n = n.toLowerCase(); return /pizza/.test(n) ? '🍕' : /burger/.test(n) ? '🍔' : /pasta|noodle/.test(n) ? '🍝' : /dosa|idli/.test(n) ? '🥞' : /biryani|rice/.test(n) ? '🍛' : /coffee/.test(n) ? '☕' : /juice/.test(n) ? '🧃' : /brownie|cake/.test(n) ? '🍫' : '🍽️'; };
export function buckets(r) {
  const t0 = sod(Date.now());
  if (r === '1W' || r === '1M') { const n = r === '1W' ? 7 : 30; return Array.from({ length: n }, (_, i) => { const s = t0 - (n - 1 - i) * DAY; return { s, e: s + DAY, l: new Date(s).toLocaleDateString('en-GB', r === '1W' ? { weekday: 'short' } : { day: 'numeric', month: 'short' }) }; }); }
  if (r === '3M') return Array.from({ length: 12 }, (_, i) => { const e = t0 + DAY - (11 - i) * 7 * DAY, s = e - 7 * DAY; return { s, e, l: new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }; });
  const d = new Date(); return Array.from({ length: 12 }, (_, i) => { const s = new Date(d.getFullYear(), d.getMonth() - (11 - i), 1); return { s: +s, e: +new Date(s.getFullYear(), s.getMonth() + 1, 1), l: s.toLocaleDateString('en-GB', { month: 'short' }) }; });
}
export const beep = () => { try { const c = new AudioContext(), o = c.createOscillator(); o.connect(c.destination); o.frequency.value = 880; o.start(); setTimeout(() => { o.stop(); c.close(); }, 300); } catch {} };
export const store = (k, d) => localStorage.getItem(k) || d;
export const TICKET_TONE = { OPEN: 'info', IN_PROGRESS: 'warn', RESOLVED: 'ok', CLOSED: '' };
