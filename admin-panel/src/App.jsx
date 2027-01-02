import { useState, useEffect, useCallback, useRef } from 'react';
import { LayoutDashboard, ClipboardList, UtensilsCrossed, QrCode, CalendarDays, Boxes, Ticket, Star, Users, BarChart3, RotateCcw, CreditCard, UserCog, LifeBuoy, Settings as SettingsIcon, ChefHat, Lock, Search, Moon, Sun, Bell, Menu as MenuIcon, LogOut, Wrench, CheckCircle2, BellRing } from 'lucide-react';
import { call, API, ApiError } from './api';
import { Toaster, ConfirmHost, toast, useTheme, Skeleton, Locked } from './ui';
import AuthForm from './AuthForm';
import { beep, store } from './lib';
import Overview from './pages/Overview';
import Orders from './pages/Orders';
import MenuPage from './pages/Menu';
import Tables from './pages/Tables';
import Floor from './pages/Floor';
import { Armchair } from 'lucide-react';
import Sales from './pages/Sales';
import Customers from './pages/Customers';
import Coupons from './pages/Coupons';
import Reservations from './pages/Reservations';
import Refunds from './pages/Refunds';
import Reviews from './pages/Reviews';
import Inventory from './pages/Inventory';
import Support from './pages/Support';
import Staff from './pages/Staff';
import SettingsPage from './pages/Settings';
import NotifyPage from './pages/Notify';
import Plan from './pages/Plan';

(() => { const h = new URLSearchParams(location.hash.slice(1)); if (h.get('t')) { try { const u = JSON.parse(h.get('u')); if (u && u.role === 'ADMIN') { sessionStorage.setItem('k', h.get('t')); sessionStorage.setItem('ku', JSON.stringify(u)); } } catch {} history.replaceState(null, '', location.pathname + location.search); } })();

const NAV = [
  ['Operate', [['overview', 'Overview', LayoutDashboard], ['orders', 'Orders', ClipboardList], ['menu', 'Menu', UtensilsCrossed], ['floor', 'Tables', Armchair], ['tables', 'QR codes', QrCode], ['reservations', 'Reservations', CalendarDays, 'reservations'], ['inventory', 'Inventory', Boxes, 'inventory']]],
  ['Grow', [['coupons', 'Coupons', Ticket, 'coupons'], ['reviews', 'Reviews', Star, 'feedback'], ['notify', 'Notifications', BellRing], ['customers', 'Customers', Users, 'analytics_basic']]],
  ['Money', [['sales', 'Sales reports', BarChart3], ['refunds', 'Refunds', RotateCcw, 'refunds'], ['plan', 'Plan & billing', CreditCard]]],
  ['Manage', [['staff', 'Staff', UserCog], ['support', 'Support', LifeBuoy], ['settings', 'Settings', SettingsIcon]]],
];
const PAGES = { overview: Overview, orders: Orders, menu: MenuPage, floor: Floor, tables: Tables, sales: Sales, customers: Customers, coupons: Coupons, reservations: Reservations, refunds: Refunds, reviews: Reviews, inventory: Inventory, support: Support, staff: Staff, settings: SettingsPage, notify: NotifyPage, plan: Plan };
const NEEDS = Object.fromEntries(NAV.flatMap(([, l]) => l.map(([k, , , f]) => [k, f])));

export default function App() {
  const [key, setKey] = useState(sessionStorage.getItem('k') || ''), [ok, setOk] = useState(false), [page, setPage] = useState('overview'), [err, setErr] = useState(''), [maint, setMaint] = useState('');
  const [orders, setOrders] = useState([]), [menu, setMenu] = useState([]), [reqs, setReqs] = useState([]), [rest, setRest] = useState({ name: '', code: '', upi: '', tables: 6 }), [feat, setFeat] = useState(null), [badges, setBadges] = useState({});
  const [range, setRange] = useState('1W'), [q, setQ] = useState(''), [upd, setUpd] = useState(new Date()), [loaded, setLoaded] = useState(false), [boot, setBoot] = useState(!!sessionStorage.getItem('k')), [nav, setNav] = useState(false), [um, setUm] = useState(false), [pageKey, setPageKey] = useState(0), [supportDraft, setSupportDraft] = useState(null);
  const [user, setUser] = useState(() => { try { return JSON.parse(sessionStorage.getItem('ku')); } catch { return null; } });
  const [base, setBase] = useState(store('dq_base', 'http://' + location.hostname + ':5173')), [kds, setKds] = useState(store('dq_kds', 'http://' + location.hostname + ':5175'));
  const [theme, flipTheme] = useTheme();
  const keyRef = useRef(key); keyRef.current = key;
  const A = useCallback((p, o) => call(p, o, keyRef.current), []);
  const slowAt = useRef(0), sig = useRef(''), seenR = useRef(null), rangeRef = useRef(range); rangeRef.current = range;
  const has = (f) => !f || !!feat?.features?.includes(f);

  const load = useCallback(async (force) => {
    try {
      const slow = force || Date.now() - slowAt.current > 60000;
      const [o, rq, m, rs, ft] = await Promise.all([A('/api/orders?days=' + (rangeRef.current === '1Y' ? 400 : 90)), A('/api/requests'), slow ? A('/api/menu') : null, slow ? A('/api/restaurant') : null, slow ? A('/api/features') : null]);
      if (seenR.current !== null && rq.length > seenR.current) beep(); seenR.current = rq.length;
      const sg = JSON.stringify([o, rq]); if (sg !== sig.current) { sig.current = sg; setOrders(o); setReqs(rq); setUpd(new Date()); }
      if (m) { slowAt.current = Date.now(); setMenu(m); } if (rs) setRest(rs); if (ft) setFeat(ft);
      if (slow && ft) { const b = {}; const jobs = [];
        if (ft.features.includes('reservations')) jobs.push(A('/api/reservations').then(l => { b.reservations = l.filter(r => r.status === 'PENDING').length; }).catch(() => {}));
        if (ft.features.includes('refunds')) jobs.push(A('/api/refunds').then(l => { b.refunds = l.filter(r => r.status === 'REQUESTED').length; }).catch(() => {}));
        jobs.push(A('/api/tickets').then(l => { b.support = l.filter(t => t.status !== 'CLOSED' && t.lastReplyBy === 'PLATFORM').length; }).catch(() => {}));
        await Promise.all(jobs); setBadges(b); }
      setOk(true); setErr(''); setBoot(false); setLoaded(true); setMaint('');
    } catch (e) { setBoot(false); if (e.status === 503) { setMaint(e.message); return; } if (e.status === 401) { out(); setErr(e.message); return; } setOk(false); setErr(e.message); }
  }, [A]);
  const out = () => { keyRef.current = ''; sessionStorage.removeItem('k'); sessionStorage.removeItem('ku'); setOk(false); setKey(''); setUser(null); setLoaded(false); setOrders([]); setUm(false); };

  useEffect(() => { if (!ok) return; let es, timer, t0, live = false, stop = false; const code = user?.restaurantCode;
    const kick = () => { clearTimeout(t0); t0 = setTimeout(() => { if (!document.hidden) load(); }, 120); };
    const loop = () => { if (stop) return; if (!document.hidden) load(); timer = setTimeout(loop, live ? 15000 : 3000); };
    if (code) { try { es = new EventSource(API + '/api/stream?r=' + encodeURIComponent(code)); es.addEventListener('hello', () => { live = true; }); es.addEventListener('changed', (e) => { window.dispatchEvent(new Event('dq-live')); if (e.data !== 'floor') kick(); }); es.onerror = () => { live = false; }; } catch {} }
    const vis = () => { if (!document.hidden) load(); }; document.addEventListener('visibilitychange', vis); timer = setTimeout(loop, 3000);
    return () => { stop = true; clearTimeout(timer); clearTimeout(t0); es && es.close(); document.removeEventListener('visibilitychange', vis); }; }, [ok, load]);
  useEffect(() => { if (key) load(true); }, [key]);
  useEffect(() => { if (key) load(); }, [range]);
  useEffect(() => { if (!maint) return; const t = setInterval(() => load(true), 15000); return () => clearInterval(t); }, [maint]);

  const go = (p) => { if (p === 'kds') { window.open(kds + '#t=' + encodeURIComponent(key) + '&u=' + encodeURIComponent(JSON.stringify(user)), '_blank'); return; } setNav(false); if (p !== page) { setPage(p); setPageKey(k => k + 1); window.scrollTo({ top: 0 }); } };
  const ctx = { A, key, user, orders, menu, reqs, rest, feat, has, range, setRange, q, setQ, base, setBase, kds, setKds, reload: load, refreshAll: () => load(true), go, supportDraft, setSupportDraft, badges, setBadges, tt: toast };

  if (maint) return <div className="maint page" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}><div><div className="lock" style={{ display: 'inline-flex', border: 0, background: 'var(--warn-soft)', color: 'var(--warn)', borderRadius: 24, padding: 22 }}><Wrench className="ico lg" /></div><h2 style={{ marginTop: 16 }}>Maintenance in progress</h2><p className="sub" style={{ maxWidth: 380, marginTop: 6 }}>{maint}</p><p className="muted" style={{ marginTop: 14, fontSize: 13 }}>This page reconnects by itself.</p></div></div>;
  if (!ok && boot) return <div className="login-form" style={{ minHeight: '100vh' }}><div className="col" style={{ width: 260 }}><Skeleton h={22} /><Skeleton h={14} w="70%" /><Skeleton h={120} /></div></div>;
  if (!ok) return <><AuthForm note={err} onAuth={(u) => { sessionStorage.setItem('k', u.token); sessionStorage.setItem('ku', JSON.stringify(u)); setUser(u); setBoot(true); setKey(u.token); }} /><Toaster /></>;

  const Page = PAGES[page], need = NEEDS[page], hr = new Date().getHours(), greet = hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening', newN = orders.filter(o => o.status === 'NEW').length + reqs.length;
  const titleOf = (NAV.flatMap(([, l]) => l).find(([k]) => k === page) || [])[1];
  const expiring = feat && (feat.status === 'EXPIRING' || feat.status === 'EXPIRED');
  const RQ = { WAITER: 'Waiter', STAFF: 'Staff', WATER: 'Water', BILL: 'Bill' };
  return <div className="app">
    <div className={'scrim' + (nav ? ' open' : '')} onClick={() => setNav(false)} />
    <aside className={'side' + (nav ? ' open' : '')}><div className="brand"><img className="mark" src="/logo-mark.png" alt="DineQbit" /><div><b>DineQbit</b><small>{rest.name || 'Restaurant'}</small></div></div>
      {NAV.map(([g, items]) => <div key={g}><div className="ngl">{g}</div>{items.map(([k, label, I, f]) => <button key={k} className={'nv' + (k === page ? ' on' : '')} onClick={() => go(k)}><I className="ico" />{label}{f && !has(f) ? <Lock className="lk" /> : (k === 'orders' && newN > 0 ? <b className="nb">{newN}</b> : badges[k] > 0 ? <b className="nb">{badges[k]}</b> : null)}</button>)}</div>)}
      <div className="ngl">Kitchen</div><button className="nv" onClick={() => go('kds')}><ChefHat className="ico" />Kitchen display</button>
      <div className="planbox" style={{ marginTop: 18 }}><div className="row between"><b>{feat?.planName || '…'}</b>{feat && <span className={'badge ' + (feat.status === 'EXPIRED' ? 'err' : feat.status === 'EXPIRING' ? 'warn' : 'brand')}>{feat.status === 'FREE' ? 'Free' : feat.status === 'EXPIRED' ? 'Expired' : feat.status === 'EXPIRING' ? feat.daysLeft + 'd left' : 'Active'}</span>}</div>
        <button className="btn soft sm block" style={{ marginTop: 10 }} onClick={() => go('plan')}>View plan</button><div className="muted" style={{ fontSize: 11.5, marginTop: 8 }}><span className="dot" style={{ color: 'var(--ok)', width: 6, height: 6 }} /> Online · updated {upd.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</div></div></aside>
    <main className="main"><div className="top"><button className="btn ghost icon burger" onClick={() => setNav(true)} aria-label="Menu"><MenuIcon className="ico" /></button><div><h2>Good {greet}, {user?.name?.split(' ')[0] || 'there'}</h2><p>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
      <div className="searchbox"><Search className="ico" /><input className="input" placeholder="Search orders, items…" value={q} onChange={e => { setQ(e.target.value); if (!['overview', 'orders'].includes(page)) go('orders'); }} /></div>
      <button className="btn icon ghost" aria-label="Toggle dark mode" onClick={flipTheme}>{theme === 'dark' ? <Sun className="ico" /> : <Moon className="ico" />}</button>
      <button className="btn icon ghost" style={{ position: 'relative' }} aria-label="Orders" onClick={() => go('orders')}><Bell className="ico" />{newN > 0 && <b className="nb" style={{ position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, borderRadius: 99, background: 'var(--accent)', color: '#fff', fontSize: 11, display: 'grid', placeItems: 'center' }}>{newN}</b>}</button>
      <div style={{ position: 'relative' }}><button className="avatar" onClick={() => setUm(!um)} aria-label="Account">{(user?.name || 'A')[0].toUpperCase()}</button>
        {um && <div className="menu-pop"><div className="who"><b>{user?.name}</b><div className="muted" style={{ fontSize: 12.5 }}>{user?.email}</div></div><button className="btn ghost" onClick={out}><LogOut className="ico" />Sign out</button></div>}</div></div>
      {reqs.length > 0 && <div className="reqs"><Bell className="ico" />Service requests{reqs.map(r => <span key={r.id} className="rq"><span>Table {r.tableNo} · {RQ[r.type]}{r.type === 'BILL' && r.orderId ? ' (#DQ' + String(r.orderId).padStart(4, '0') + ')' : ''}</span><button className="btn sm primary" onClick={async () => { try { await A(`/api/requests/${r.id}/done`, { method: 'PATCH' }); toast('Request marked done'); load(); } catch (e) { toast.err(e.message); } }}><CheckCircle2 className="ico sm" />Done</button></span>)}</div>}
      {expiring && page !== 'plan' && <div className={'banner ' + (feat.status === 'EXPIRED' ? 'err' : 'warn')}><CreditCard className="ico" /><span className="grow">{feat.status === 'EXPIRED' ? 'Your plan has expired and you are on Free features.' : `Your plan expires in ${feat.daysLeft} day${feat.daysLeft === 1 ? '' : 's'}.`}</span><button className="btn sm" onClick={() => go('plan')}>Renew</button></div>}
      {!loaded ? <div className="col"><Skeleton h={34} w={260} /><div className="grid g4"><Skeleton h={96} /><Skeleton h={96} /><Skeleton h={96} /><Skeleton h={96} /></div><Skeleton h={260} /></div>
        : need && !has(need) ? <Locked title={`${feat.featureLabels[need]} is not in your plan`} text={`Upgrade to the ${feat.plans.find(p => p.features.includes(need))?.name} plan or higher to use this.`} action={<div className="row"><button className="btn primary" onClick={() => go('plan')}>Compare plans</button><button className="btn" onClick={() => { setSupportDraft({ category: 'PLAN', subject: 'Upgrade request: ' + feat.featureLabels[need] }); go('support'); }}>Ask support</button></div>} />
          : <div key={pageKey} className="page"><Page c={ctx} /></div>}</main>
    <Toaster /><ConfirmHost /></div>;
}
