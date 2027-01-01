export const API = import.meta.env.VITE_API || `http://${location.hostname}:8080`;
export class ApiError extends Error { constructor(m, status, maintenance) { super(m); this.status = status; this.maintenance = maintenance; } }
/** Never show technical text (SQL, JDBC, stack traces) to people. */
const TECH = /jdbc|hikari|entitymanager|sqlstate|psql|org\.|java\.|exception|could not (open|execute|extract)|connection is not available|unable to acquire|constraint|\bsql\b|timed out after/i;
export const friendly = (m, status) => !m ? 'Something went wrong. Please try again.' : TECH.test(m) ? (status === 409 ? 'That already exists. Please check and try again.' : "We couldn't reach the server just now. Please try again in a few seconds.") : m;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
export const call = async (p, o = {}, token = '') => {
  const h = { 'Content-Type': 'application/json', ...o.headers }; if (token) h.Authorization = 'Bearer ' + token;
  const rc = sessionStorage.getItem('dq_rest'); if (rc) h['X-Restaurant'] = rc;
  const safe = !o.method || o.method === 'GET';
  for (let attempt = 0; ; attempt++) {
    let r; try { r = await fetch(API + p, { signal: AbortSignal.timeout?.(!o.method || o.method === 'GET' ? 30000 : 60000), ...o, headers: h }); } catch { if (safe && attempt < 2) { await sleep(1500 * (attempt + 1)); continue; } throw new ApiError('Cannot reach the server. Check your connection and try again.', 0); }
    if (r.ok) return r.status === 204 || r.headers.get('content-length') === '0' ? null : r.json();
    let m = '', mt = false, retry = false; try { const j = await r.json(); m = j.message || ''; mt = !!j.maintenance; retry = !!j.retry; } catch {}
    if (retry && attempt < 2) { await sleep(2500 * (attempt + 1)); continue; }   // database waking up: try again quietly
    if (r.status === 503 && mt) window.dispatchEvent(new CustomEvent('dq-maint', { detail: m }));
    throw new ApiError(friendly(m || 'Something went wrong (' + r.status + ')', r.status), r.status, mt);
  }
};
export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
