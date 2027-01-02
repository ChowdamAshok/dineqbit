import { useState, useEffect, useCallback } from 'react';
import { LayoutDashboard, Store, CreditCard, Activity, HardDrive, LifeBuoy, Megaphone, ShieldCheck, Moon, Sun, LogOut, Menu as MenuIcon, Wrench } from 'lucide-react';
import { call } from './api';
import { Toaster, ConfirmHost, toast, useTheme, Field, Skeleton, PasswordInput, ForgotModal } from './ui';
import Overview from './pages/Overview';
import Restaurants from './pages/Restaurants';
import Subscriptions from './pages/Subscriptions';
import Analytics from './pages/Analytics';
import Storage from './pages/Storage';
import Tickets from './pages/Tickets';
import Offers from './pages/Offers';
import PlatformPage from './pages/Platform';

const NAV = [['Platform', [['overview', 'Overview', LayoutDashboard], ['restaurants', 'Restaurants', Store], ['subscriptions', 'Subscriptions', CreditCard]]], ['Insights', [['analytics', 'Usage analytics', Activity], ['storage', 'Storage', HardDrive]]], ['Support', [['tickets', 'Support tickets', LifeBuoy], ['offers', 'Offers & ads', Megaphone]]], ['Operations', [['platform', 'Health & security', ShieldCheck]]]];
const PAGES = { overview: Overview, restaurants: Restaurants, subscriptions: Subscriptions, analytics: Analytics, storage: Storage, tickets: Tickets, offers: Offers, platform: PlatformPage };

function Login({ onAuth }) {
  const [f, setF] = useState({ email: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [forgot, setForgot] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { onAuth(await call('/api/staff/login', { method: 'POST', body: JSON.stringify({ ...f, panel: 'super' }) })); } catch (x) { setErr(x.message); } setBusy(false); };
  return <div className="login-wrap"><form onSubmit={submit}><div className="brand" style={{ padding: 0 }}><img className="mark" src="/logo-mark.png" alt="DineQbit" /><div><b style={{ color: 'var(--ink)' }}>DineQbit Platform</b><small>Owner console</small></div></div>
    <Field label="Email"><input aria-label="Email" className="input" type="email" autoComplete="username" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required /></Field><Field label="Password"><PasswordInput value={f.password} onChange={e => setF({ ...f, password: e.target.value })} required /></Field><button type="button" className="linkbtn" style={{ alignSelf: 'flex-end', marginTop: -8 }} onClick={() => setForgot(true)}>Forgot password?</button>
    {err && <p className="err-text">{err}</p>}<button className="btn primary lg block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form>{forgot && <ForgotModal scope="staff" initialEmail={f.email} onClose={() => setForgot(false)} />}<Toaster /></div>;
}

export default function App() {
  const [token, setToken] = useState(sessionStorage.getItem('sk') || ''), [user, setUser] = useState(() => { try { return JSON.parse(sessionStorage.getItem('su')); } catch { return null; } });
  const [page, setPage] = useState('overview'), [list, setList] = useState([]), [ov, setOv] = useState(null), [loaded, setLoaded] = useState(false), [nav, setNav] = useState(false), [pk, setPk] = useState(0), [sel, setSel] = useState(null);
  const [base, setBaseS] = useState(localStorage.getItem('dq_base') || 'http://' + location.hostname + ':5173'), [theme, flipTheme] = useTheme('dq-theme-s', 'light');
  const logout = () => { sessionStorage.removeItem('sk'); sessionStorage.removeItem('su'); setToken(''); setUser(null); setLoaded(false); setList([]); };
  const A = useCallback((p, o) => call(p, o, token).catch(e => { if (e.status === 401 || /expired|no longer|log in again/i.test(e.message)) logout(); throw e; }), [token]);
  const load = useCallback(async () => { try { const [l, o] = await Promise.all([A('/api/platform/restaurants'), A('/api/platform/overview')]); setList(l); setOv(o); setLoaded(true); } catch (e) { toast.err(e.message); } }, [A]);
  useEffect(() => { if (token) { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 30000); return () => clearInterval(t); } }, [token, load]);
  useEffect(() => { if (list.length && sel == null) setSel(list[0].id); }, [list]);
  if (!token || !user) return <Login onAuth={(u) => { sessionStorage.setItem('sk', u.token); sessionStorage.setItem('su', JSON.stringify(u)); setUser(u); setToken(u.token); }} />;
  const go = (p) => { setNav(false); if (p !== page) { setPage(p); setPk(k => k + 1); window.scrollTo({ top: 0 }); } };
  const c = { A, list, reload: load, ov, base, setBase: (v) => { setBaseS(v); localStorage.setItem('dq_base', v); }, go, sel, setSel, tt: toast, user };
  const Page = PAGES[page], title = NAV.flatMap(([, l]) => l).find(([k]) => k === page)?.[1];
  return <div className="app"><div className={'scrim' + (nav ? ' open' : '')} onClick={() => setNav(false)} />
    <aside className={'side' + (nav ? ' open' : '')}><div className="brand"><img className="mark" src="/logo-mark.png" alt="DineQbit" /><div><b>DineQbit</b><small>Platform owner</small></div></div>
      {NAV.map(([g, items]) => <div key={g}><div className="ngl">{g}</div>{items.map(([k, l, I]) => <button key={k} className={'nv' + (k === page ? ' on' : '')} onClick={() => go(k)}><I className="ico" />{l}{k === 'tickets' && ov?.openTickets > 0 && <b className="nb">{ov.openTickets}</b>}</button>)}</div>)}
      <div className="who"><b>Platform owner</b><small>{user.email}</small><button className="btn sm block" onClick={logout}><LogOut className="ico sm" />Sign out</button></div></aside>
    <main className="main"><div className="top"><button className="btn ghost icon burger" onClick={() => setNav(true)} aria-label="Menu"><MenuIcon className="ico" /></button><div className="grow">{title}</div><button className="btn icon ghost" onClick={flipTheme} aria-label="Theme">{theme === 'dark' ? <Sun className="ico" /> : <Moon className="ico" />}</button></div>
      {ov?.maintenance && <div className="mbanner"><Wrench className="ico" /><span className="grow">Maintenance mode is ON. Customers and restaurants see the maintenance screen.</span><button className="btn sm" onClick={() => go('platform')}>Manage</button></div>}
      {!loaded ? <div className="col"><Skeleton h={34} w={260} /><div className="grid g4"><Skeleton h={96} /><Skeleton h={96} /><Skeleton h={96} /><Skeleton h={96} /></div></div> : <div key={pk} className="page"><Page c={c} /></div>}</main><Toaster /><ConfirmHost /></div>;
}
