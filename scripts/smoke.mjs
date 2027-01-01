// Quick check after a deploy:  node scripts/smoke.mjs https://your-backend.onrender.com RESTAURANT_CODE
const [base, code] = process.argv.slice(2);
if (!base || !code) { console.log('Usage: node scripts/smoke.mjs <backend-url> <restaurant-code>'); process.exit(1); }
let failed = 0;
async function check(name, path, ok, opts = {}) {
  try {
    const r = await fetch(base.replace(/\/$/, '') + path, { ...opts, headers: { 'X-Restaurant': code, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(180000) });
    const good = ok(r.status); if (!good) failed++;
    console.log((good ? 'PASS ' : 'FAIL ') + name + ' (' + r.status + ')');
  } catch (e) { failed++; console.log('FAIL ' + name + ' (' + e.message + ')'); }
}
const open = (s) => s === 200, locked = (s) => s === 401 || s === 403;
await check('server is up', '/api/health', open);
await check('restaurant config', '/api/config', open);
await check('menu', '/api/menu', open);
await check('customer care contact', '/api/support', open);
await check('orders need a staff login', '/api/orders', locked);
await check('restaurant settings need a login', '/api/restaurant', locked);
await check('floor view needs a login', '/api/floor', locked);
await check('platform data needs the owner login', '/api/platform/security', locked);
await check('changing support contact needs the owner login', '/api/platform/support', locked, { method: 'PUT', body: '{}' });
console.log(failed ? failed + ' check(s) failed' : 'All checks passed'); process.exit(failed ? 1 : 0);
