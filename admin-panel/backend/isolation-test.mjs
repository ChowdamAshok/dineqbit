// Proves that one restaurant can never read or change another restaurant's data.
// Run with the backend running:   SUPER_EMAIL=you@example.com SUPER_PASSWORD=yourpass node isolation-test.mjs
// (optional) API=http://localhost:8080
const API = process.env.API || 'http://localhost:8080', SE = process.env.SUPER_EMAIL, SP = process.env.SUPER_PASSWORD;
if (!SE || !SP) { console.log('Set SUPER_EMAIL and SUPER_PASSWORD first.'); process.exit(2); }
let pass = 0, fail = 0; const failed = [];
const call = async (p, { method = 'GET', body, token, rest, cust } = {}) => { const h = { 'Content-Type': 'application/json' }; if (token) h.Authorization = 'Bearer ' + token; if (rest) h['X-Restaurant'] = rest; if (cust) h['X-Customer-Token'] = cust;
  const r = await fetch(API + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json(); } catch {} return { s: r.status, j }; };
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('  PASS', name); } else { fail++; failed.push(name); console.log('  FAIL', name, extra); } };
const denied = (r) => r.s >= 400 && r.s < 500;
const tag = Date.now().toString(36);

(async () => {
  console.log('Signing in as platform owner…'); const sup = await call('/api/staff/login', { method: 'POST', body: { email: SE, password: SP, panel: 'super' } }); if (!sup.j?.token) { console.log('Super admin login failed:', sup.j?.message); process.exit(2); }
  const S = sup.j.token, mk = async (n) => { const r = await call('/api/platform/restaurants', { method: 'POST', token: S, body: { name: 'Isolation ' + n + ' ' + tag, adminName: 'Admin ' + n, adminEmail: `iso-${n}-${tag}@test.dev`.toLowerCase(), adminPassword: 'isolation-pass-1', plan: 'ENTERPRISE', cycle: 'MONTHLY' } }); if (!r.j?.code) { console.log('Could not create restaurant', n, r.j); process.exit(2); } return r.j; };
  const A = await mk('A'), B = await mk('B'); console.log('Created hotel A', A.code, 'and hotel B', B.code);
  const login = async (email, panel) => (await call('/api/staff/login', { method: 'POST', body: { email, password: 'isolation-pass-1', panel } })).j.token;
  const aAdmin = await login(A.adminEmail, 'admin'), bAdmin = await login(B.adminEmail, 'admin');
  const reg = async (R, n) => { await call('/api/staff/register', { method: 'POST', body: { name: 'Chef ' + n, email: `chef-${n}-${tag}@test.dev`, password: 'isolation-pass-1', role: 'KITCHEN', code: R.kitchenCode } }); return login(`chef-${n}-${tag}@test.dev`, 'kitchen'); };
  const aKit = await reg(A, 'a'), bKit = await reg(B, 'b');
  const bMenu = (await call('/api/menu', { rest: B.code })).j, aMenu = (await call('/api/menu', { rest: A.code })).j;
  const bItem = bMenu[0], aItem = aMenu[0];
  const bOrder = (await call('/api/orders', { method: 'POST', rest: B.code, body: { tableNo: 1, clientRef: 'iso-b-' + tag, payMethod: 'CASH', items: [{ menuItemId: bItem.id, qty: 1 }] } })).j;
  const aOrder = (await call('/api/orders', { method: 'POST', rest: A.code, body: { tableNo: 1, clientRef: 'iso-a-' + tag, payMethod: 'CASH', items: [{ menuItemId: aItem.id, qty: 1 }] } })).j;
  ok('setup: both hotels have an order', bOrder?.id && aOrder?.id, JSON.stringify([bOrder, aOrder]).slice(0, 120));

  console.log('\n1. Hotel A must never see Hotel B\'s orders');
  let r = await call('/api/orders?days=2', { token: aAdmin }); ok('A admin order list has no B orders', r.s === 200 && !r.j.some(o => o.id === bOrder.id));
  r = await call('/api/orders?days=2', { token: aKit }); ok('A kitchen order list has no B orders', r.s === 200 && !r.j.some(o => o.id === bOrder.id));
  r = await call('/api/orders?days=2', { token: aAdmin, rest: B.code }); ok('A admin + B restaurant header still sees only A', r.s === 200 && !r.j.some(o => o.id === bOrder.id));
  r = await call('/api/orders/track?refs=iso-b-' + tag, { rest: A.code }); ok('B order reference does not resolve inside A', r.s !== 200 || (Array.isArray(r.j) && r.j.length === 0));
  r = await call(`/api/orders/${bOrder.id}/status?status=CANCELLED`, { method: 'PATCH', token: aAdmin }); ok('A admin cannot change B order status', denied(r), 'status ' + r.s);
  r = await call(`/api/orders/${bOrder.id}/status?status=CANCELLED`, { method: 'PATCH', token: aAdmin, rest: B.code }); ok('…even when sending B\'s restaurant header', denied(r), 'status ' + r.s);
  r = await call(`/api/orders/${bOrder.id}/paid?value=true`, { method: 'PATCH', token: aAdmin }); ok('A admin cannot mark B order paid', denied(r));
  r = await call('/api/refunds', { method: 'POST', token: aAdmin, body: { orderId: bOrder.id, amount: 10, reason: 'x' } }); ok('A admin cannot refund B order', denied(r));
  r = await call('/api/orders/cancel', { method: 'POST', rest: A.code, body: { ref: 'iso-b-' + tag } }); ok('A guest cannot cancel B order', denied(r));

  console.log('\n2. Hotel A must never edit Hotel B\'s menu');
  r = await call('/api/menu', { method: 'POST', token: aAdmin, body: { ...bItem, name: 'HACKED', price: 1 } }); ok('A admin cannot overwrite B dish', denied(r), 'status ' + r.s);
  r = await call(`/api/menu/${bItem.id}`, { method: 'DELETE', token: aAdmin }); ok('A admin cannot delete B dish', denied(r), 'status ' + r.s);
  r = await call('/api/menu', { method: 'POST', token: aKit, body: { name: 'x', price: 1, category: 'x' } }); ok('A kitchen cannot add dishes', denied(r));
  const bAfter = (await call('/api/menu', { rest: B.code })).j.find(m => m.id === bItem.id); ok('B dish is unchanged', bAfter && bAfter.name === bItem.name && bAfter.price === bItem.price);

  console.log('\n3. Hotel A must never delete Hotel B\'s staff');
  const bStaff = (await call('/api/staff', { token: bAdmin })).j; const bChef = bStaff.find(u => u.role === 'KITCHEN');
  r = await call(`/api/staff/${bChef.id}`, { method: 'DELETE', token: aAdmin }); ok('A admin cannot delete B staff', denied(r), 'status ' + r.s);
  r = await call('/api/staff', { token: aAdmin }); ok('A staff list has no B staff', r.s === 200 && !r.j.some(u => u.id === bChef.id));
  r = await call(`/api/staff/${bChef.id}`, { method: 'DELETE', token: aKit }); ok('A kitchen cannot delete anyone', denied(r));
  ok('B chef still exists', (await call('/api/staff', { token: bAdmin })).j.some(u => u.id === bChef.id));

  console.log('\n4. Kitchen staff from Hotel A must never use Hotel B\'s kitchen');
  r = await call(`/api/orders/${bOrder.id}/items/1?status=PREPARING`, { method: 'PATCH', token: aKit }); ok('A kitchen cannot update B dish status', denied(r), 'status ' + r.s);
  r = await call(`/api/orders/${bOrder.id}/status?status=READY`, { method: 'PATCH', token: aKit, rest: B.code }); ok('A kitchen cannot move B orders', denied(r));
  r = await call('/api/requests', { token: aKit, rest: B.code }); ok('A kitchen sees no B service requests', r.s === 200 && Array.isArray(r.j) && r.j.every(q => q.restaurantId !== B.id));
  r = await call('/api/restaurant', { token: aKit, rest: B.code }); ok('A kitchen gets A restaurant details, not B', r.s === 200 && r.j.code === A.code);
  ok('B order is still NEW', (await call('/api/orders?days=2', { token: bAdmin })).j.find(o => o.id === bOrder.id)?.status === 'NEW');

  console.log('\n5. A customer token from Hotel A must not work in Hotel B');
  const cust = (await call('/api/customers/signup', { method: 'POST', rest: A.code, body: { name: 'Guest', email: `guest-${tag}@test.dev`, password: 'isolation-pass-1' } })).j; ok('guest signed up at A', !!cust?.token);
  r = await call('/api/customers/me', { cust: cust.token, rest: B.code }); ok('A token rejected by B (profile)', r.s === 401 || r.s === 403, 'status ' + r.s);
  r = await call('/api/games/score', { method: 'POST', cust: cust.token, rest: B.code, body: { game: 'x', score: 500 } }); ok('A token rejected by B (game coins)', denied(r));
  r = await call('/api/customers/me', { method: 'PUT', cust: cust.token, rest: B.code, body: { name: 'Hacker' } }); ok('A token cannot edit a profile through B', denied(r));
  r = await call('/api/orders', { method: 'POST', cust: cust.token, rest: B.code, body: { tableNo: 1, clientRef: 'iso-x-' + tag, payMethod: 'CASH', items: [{ menuItemId: bItem.id, qty: 1 }] } });
  ok('order placed in B with an A token is not linked to the A guest', r.s >= 400 || !r.j.customerId);
  r = await call('/api/customers/login', { method: 'POST', rest: B.code, body: { email: `guest-${tag}@test.dev`, password: 'isolation-pass-1' } }); ok('same email has no account at B', r.s === 401);

  console.log('\n6. Other restaurant data');
  const cp = (await call('/api/coupons', { method: 'POST', token: bAdmin, body: { code: 'ISO' + tag.toUpperCase().slice(0, 5), kind: 'PERCENT', amount: 10, active: true, visible: true } })).j;
  if (cp?.id) { r = await call(`/api/coupons/${cp.id}/active?value=false`, { method: 'PATCH', token: aAdmin }); ok('A admin cannot pause a B coupon', denied(r)); r = await call('/api/coupons/' + cp.id, { method: 'DELETE', token: aAdmin }); ok('A admin cannot delete a B coupon', denied(r)); r = await call('/api/coupons', { token: aAdmin }); ok('A coupon list has no B coupons', r.j.every(c => c.id !== cp.id)); }
  r = await call('/api/platform/restaurants', { token: aAdmin }); ok('A admin cannot use platform-owner endpoints', denied(r));
  r = await call('/api/platform/restaurants/' + B.id + '/subscription', { method: 'PUT', token: aAdmin, body: { plan: 'FREE' } }); ok('A admin cannot change B\'s plan', denied(r));

  console.log('\nCleaning up…'); for (const R of [A, B]) await call(`/api/platform/restaurants/${R.id}/active?value=false`, { method: 'PATCH', token: S });
  console.log(`\n${fail ? 'SOME CHECKS FAILED' : 'ALL CHECKS PASSED'}: ${pass} passed, ${fail} failed`); if (fail) console.log('Failed:\n - ' + failed.join('\n - ')); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('Test crashed:', e.message); process.exit(2); });
