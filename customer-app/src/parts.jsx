import StreakPage from './streak';
import Notify, { stopNotifications } from './notify';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Gift, Star, Wrench, CalendarDays, Users, Phone, PenLine, LogOut, Save, KeyRound, Coins } from 'lucide-react';
import { API, call } from './api';
import { emoji, auth, TK } from './session';
import { Field, toast, PasswordInput } from './ui';

export const Pic = ({ m, s = 84, r = 13 }) => <div className="pic" style={{ width: s, height: s, fontSize: typeof s === 'number' ? s * .5 : undefined, borderRadius: r }}>{m.imageUrl ? <img src={m.imageUrl} alt="" loading="lazy" /> : emoji(m.name)}</div>;
export const VegDot = ({ veg }) => veg == null ? null : <span className={'vdot' + (veg ? '' : ' nv')} title={veg ? 'Vegetarian' : 'Non-vegetarian'} />;
export const Stars = ({ v }) => <span className="stars" style={{ '--p': (v / 5 * 100) + '%' }} aria-label={v + ' out of 5'} />;

export function useFly() {
  const cartRef = useRef(null); const [bump, setBump] = useState(0);
  const fly = (from, m) => {
    const to = cartRef.current;
    if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) { setBump(b => b + 1); return; }
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), d = document.createElement('div'); d.className = 'fly';
    if (m?.imageUrl) { const im = new Image(); im.src = m.imageUrl; d.appendChild(im); } else d.textContent = emoji(m?.name);
    d.style.left = (a.left + a.width / 2 - 20) + 'px'; d.style.top = (a.top + a.height / 2 - 20) + 'px'; document.body.appendChild(d);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const an = d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .25 - 80}px) scale(.9)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: .6 }], { duration: 760, easing: 'cubic-bezier(.4,.05,.6,.95)' });
    an.onfinish = () => { d.remove(); setBump(x => x + 1); };
  };
  return { cartRef, fly, bump };
}

/** Instant updates: the server pushes a tiny "changed" signal; polling is only a slow safety net (and pauses when the tab is hidden). */
export function useLive(code, enabled, tick) {
  useEffect(() => {
    if (!enabled || !code) return; let es, timer, t0, live = false, stop = false;
    const kick = () => { clearTimeout(t0); t0 = setTimeout(() => { if (!document.hidden) tick.current(); }, 120); };
    const loop = () => { if (stop) return; if (!document.hidden) tick.current(); timer = setTimeout(loop, live ? 20000 : 3000); };
    try { es = new EventSource(API + '/api/stream?r=' + encodeURIComponent(code)); es.addEventListener('hello', () => { live = true; }); es.addEventListener('changed', kick); es.onerror = () => { live = false; }; } catch {}
    const vis = () => { if (!document.hidden) tick.current(); }; document.addEventListener('visibilitychange', vis); timer = setTimeout(loop, 3000);
    return () => { stop = true; clearTimeout(timer); clearTimeout(t0); es && es.close(); document.removeEventListener('visibilitychange', vis); };
  }, [code, enabled]);
}

export function UpiQR({ link }) { const [s, setS] = useState(''); useEffect(() => { QRCode.toDataURL(link, { width: 220, margin: 1 }).then(setS); }, [link]); return s ? <img src={s} width="190" height="190" alt="UPI QR code" style={{ borderRadius: 12, border: '1px solid var(--line)' }} /> : null; }

export function Welcome({ name, table, done }) {
  return <div className={'welcome' + (done ? ' out' : '')}>
    <svg className="plate" viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><g className="steam"><path d="M44 36c-6-8 6-12 0-22" /><path d="M60 36c-6-8 6-12 0-22" /><path d="M76 36c-6-8 6-12 0-22" /></g><path d="M18 62h84" /><path d="M24 62c0 22 16 36 36 36s36-14 36-36" /><path d="M40 106h40" /></svg>
    <img src="/logo.png" alt="DineQbit" width="150" style={{ borderRadius: 20 }} /><p className="wl">Welcome to</p><h1 className="display">{name || 'DineQbit'}</h1><p className="wt">{table ? 'Table ' + table : 'Dine smart'}</p><div className="wbar"><i /></div></div>;
}
export function Maintenance({ message }) {
  useEffect(() => { const t = setInterval(async () => { try { const s = await fetch(API + '/api/status').then(r => r.json()); if (!s.maintenance) location.reload(); } catch {} }, 20000); return () => clearInterval(t); }, []);
  return <div className="maint page"><div><div className="m-ic"><Wrench /></div><h2 style={{ fontSize: 24 }}>We'll be right back</h2><p className="sub" style={{ maxWidth: 340, margin: '8px auto 0' }}>{message || 'DineQbit is being updated. Please try again in a few minutes.'}</p><p className="muted" style={{ marginTop: 16, fontSize: 13 }}>This page refreshes by itself.</p></div></div>;
}

export function NoteEditor({ value = '', onChange, chips }) {
  const list = value.split(',').map(s => s.trim()).filter(Boolean), has = (c) => list.includes(c);
  const toggle = (c) => onChange((has(c) ? list.filter(x => x !== c) : [...list, c]).join(', ').slice(0, 120));
  return <div className="notebox"><div className="notechips">{chips.map(c => <button key={c} type="button" className={has(c) ? 'on' : ''} onClick={() => toggle(c)}>{c}</button>)}</div>
    <input className="input sm" maxLength={120} placeholder="Anything else for the chef? e.g. extra masala" value={value} onChange={e => onChange(e.target.value)} /></div>;
}

export function Loyalty({ user, goal, onLogin }) {
  const [open, setOpen] = useState(false);
  if (!goal) return null; const st = Math.min(goal, user?.stamps || 0), free = user?.freeStarters || 0, left = goal - st;
  return <><div className="card loyal rise" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={(e) => { if (!e.target.closest('button')) setOpen(true); }} onKeyDown={(e) => { if (e.key === 'Enter') setOpen(true); }}><div className="lt"><h4><Gift className="ico" style={{ color: 'var(--accent)' }} />Free starter rewards</h4><span className="badge accent">{goal} visit days</span></div>
    <div className="stamps">{Array.from({ length: goal }, (_, i) => <div key={i} className={'stamp' + (i < st ? ' on' : i === goal - 1 ? ' gift' : '')} style={{ '--i': i }}>{i < st ? <Check className="ico sm" /> : i === goal - 1 ? <Gift className="ico sm" /> : i + 1}</div>)}</div>
    {user ? <p className="sub" style={{ marginTop: 12, fontSize: 13.5 }}>{left === 1 ? 'One more visit day and your next starter is free.' : left + ' more visit days to your next free starter. Under 4 visits lapse when a new month starts.'}</p>
      : <div className="row between" style={{ marginTop: 12 }}><span className="sub" style={{ fontSize: 13.5 }}>Log in to start collecting stamps.</span><button className="btn sm soft" onClick={onLogin}>Log in</button></div>}
    {free > 0 && <div className="reward"><Gift className="ico" />You have {free} free starter{free > 1 ? 's' : ''}! Add a starter to your cart and claim it there.</div>}<p className="sub" style={{ marginTop: 8, fontWeight: 700, color: 'var(--brand)', fontSize: 13 }}>See my streak road →</p></div>
    {open && <StreakPage user={user} goal={goal} onClose={() => setOpen(false)} onLogin={() => { setOpen(false); onLogin(); }} />}</>;
}

export function FeedbackBox({ o, reviewed, onDone }) {
  const todo = o.items.filter(l => !(reviewed || []).includes(l.menuItemId));
  const [r, setR] = useState({}), [c, setC] = useState({}), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  if (!todo.length) return <div className="badge ok" style={{ height: 'auto', padding: '8px 12px' }}><Star className="ico sm" />Thanks for your feedback!</div>;
  const rated = Object.keys(r).filter(k => r[k] > 0);
  const submit = async () => { setBusy(true); setErr(''); try { await call('/api/feedback', { method: 'POST', body: JSON.stringify({ ref: o.clientRef, items: rated.map(id => ({ menuItemId: +id, rating: r[id], comment: c[id] || '' })) }) }); onDone(); } catch (e) { setErr(e.message); } setBusy(false); };
  return <div className="fbbox"><b>How was your food?</b>{todo.map(l => <div key={l.menuItemId} className="col" style={{ gap: 6 }}><div className="row between"><span>{l.name.replace(' (free reward)', '')}</span>
    <span className="starpick">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={n <= (r[l.menuItemId] || 0) ? 'on' : ''} onClick={() => setR({ ...r, [l.menuItemId]: n })} aria-label={n + ' stars'}>★</button>)}</span></div>
    {r[l.menuItemId] > 0 && <input className="input sm" maxLength={255} placeholder={'Tell us more about the ' + l.name + ' (optional)'} value={c[l.menuItemId] || ''} onChange={e => setC({ ...c, [l.menuItemId]: e.target.value })} />}</div>)}
    {err && <p className="err-text">{err}</p>}<button className="btn primary block" disabled={busy || !rated.length} onClick={submit}>{busy ? 'Sending…' : 'Submit feedback'}</button></div>;
}

/** Book a table ahead of time: opened from a link like  /?r=CODE&reserve=1 */
export function Reserve() {
  const [cfg, setCfg] = useState(null), [f, setF] = useState({ customerName: '', phone: '', partySize: 2, slotDate: new Date().toISOString().slice(0, 10), slotTime: '19:30', note: '' }), [busy, setBusy] = useState(false), [done, setDone] = useState(false), [err, setErr] = useState('');
  useEffect(() => { call('/api/config').then(setCfg).catch(e => setErr(e.message)); }, []);
  const send = async () => { setBusy(true); setErr(''); try { await call('/api/reservations/request', { method: 'POST', body: JSON.stringify({ ...f, partySize: +f.partySize }) }); setDone(true); } catch (e) { setErr(e.message); } setBusy(false); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (done) return <div className="shell success page"><svg className="tick" viewBox="0 0 84 84"><circle cx="42" cy="42" r="40" /><circle className="ring" cx="42" cy="42" r="38" /><path d="M26 43l11 11 21-23" /></svg>
    <h2>Request sent</h2><p className="sub">{cfg?.name || 'The restaurant'} will confirm your table for {f.partySize} on {f.slotDate} at {f.slotTime}. Keep your phone nearby — they may call you.</p></div>;
  return <div className="shell page" style={{ paddingTop: 26 }}><h1 className="display" style={{ color: 'var(--brand)', fontSize: 28 }}>{cfg?.name || 'Reserve a table'}</h1><p className="sub" style={{ margin: '4px 0 18px' }}>Book your table in a minute. The restaurant will confirm by phone.</p>
    {cfg && cfg.reservations === false && <div className="card pad"><b>Online booking isn't available</b><p className="sub">Please call the restaurant{cfg.phone ? ' on ' + cfg.phone : ''} to book a table.</p></div>}
    {(!cfg || cfg.reservations !== false) && <div className="card pad col" style={{ gap: 14 }}>
      <Field label="Your name"><input className="input" value={f.customerName} onChange={set('customerName')} maxLength={60} /></Field>
      <Field label="Phone number"><input className="input" inputMode="tel" value={f.phone} onChange={set('phone')} maxLength={16} placeholder="10-digit mobile number" /></Field>
      <div className="grid g2"><Field label="Guests"><input className="input" type="number" min="1" max="30" value={f.partySize} onChange={set('partySize')} /></Field><Field label="Time"><input className="input" type="time" value={f.slotTime} onChange={set('slotTime')} /></Field></div>
      <Field label="Date"><input className="input" type="date" min={new Date().toISOString().slice(0, 10)} value={f.slotDate} onChange={set('slotDate')} /></Field>
      <Field label="Anything we should know? (optional)"><textarea className="textarea" maxLength={200} value={f.note} onChange={set('note')} placeholder="Birthday, high chair, window seat…" /></Field>
      {err && <p className="err-text">{err}</p>}<button className="btn primary xl block" disabled={busy} onClick={send}><CalendarDays className="ico" />{busy ? 'Sending…' : 'Request table'}</button></div>}</div>;
}

/** My profile: edit name and phone, change password, see rewards. */
export function Profile({ user, setUser, goal, onLogout }) {
  const [f, setF] = useState({ name: user.name || '', phone: user.phone || '' }), [pw, setPw] = useState({ current: '', password: '', again: '' }), [busy, setBusy] = useState(false), [pb, setPb] = useState(false), [err, setErr] = useState(''), [perr, setPerr] = useState('');
  const dirty = f.name.trim() !== (user.name || '') || f.phone !== (user.phone || '');
  const save = async () => { setBusy(true); setErr(''); try { setUser(await call('/api/customers/me', { method: 'PUT', body: JSON.stringify(f), ...auth() })); toast('Profile saved'); } catch (e) { setErr(e.message); } setBusy(false); };
  const change = async () => { setPerr(''); if (pw.password !== pw.again) { setPerr('The new passwords do not match.'); return; } setPb(true);
    try { const u = await call('/api/customers/me/password', { method: 'POST', body: JSON.stringify({ current: pw.current, password: pw.password }), ...auth() }); localStorage.setItem(TK(), u.token); setUser(u); setPw({ current: '', password: '', again: '' }); toast('Password changed'); } catch (e) { setPerr(e.message); } setPb(false); };
  return <div className="page col" style={{ gap: 14 }}><h2 style={{ fontSize: 24 }}>My profile</h2>
    <div className="card pad row" style={{ gap: 14 }}><div className="pic" style={{ width: 60, height: 60, borderRadius: '50%', fontFamily: 'var(--display)', fontSize: 26, fontWeight: 700, color: 'var(--brand)' }}>{(user.name || '?')[0].toUpperCase()}</div><div className="grow" style={{ minWidth: 0 }}><h3 style={{ fontSize: 18 }}>{user.name}</h3><small className="muted" style={{ wordBreak: 'break-all' }}>{user.email}</small></div><span className="badge accent" style={{ height: 30, fontSize: 14 }}><Coins className="ico sm" />{user.coins}</span></div>
    <div className="card pad col" style={{ gap: 14 }}><h3 className="sec" style={{ margin: 0 }}>Your details</h3>
      <Field label="Full name"><input className="input" value={f.name} maxLength={60} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Mobile number" hint="Optional. The restaurant may call you about a booking."><input className="input" inputMode="tel" maxLength={16} placeholder="e.g. 98765 43210" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
      <Field label="Email" hint="Your email is your login and can't be changed here."><input className="input" value={user.email} disabled /></Field>
      {err && <p className="err-text">{err}</p>}<button className="btn primary block" disabled={busy || !dirty || !f.name.trim()} onClick={save}><Save className="ico sm" />{busy ? 'Saving…' : 'Save changes'}</button></div>
    <Loyalty user={user} goal={goal} onLogin={() => {}} />
    <div className="card pad col" style={{ gap: 14 }}><h3 className="sec" style={{ margin: 0 }}><KeyRound className="ico sm" style={{ verticalAlign: -3 }} /> Change password</h3>
      <Field label="Current password"><PasswordInput value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /></Field>
      <Field label="New password" hint="8 or more characters"><PasswordInput value={pw.password} onChange={e => setPw({ ...pw, password: e.target.value })} autoComplete="new-password" /></Field>
      <Field label="Repeat new password"><PasswordInput value={pw.again} onChange={e => setPw({ ...pw, again: e.target.value })} autoComplete="new-password" /></Field>
      {perr && <p className="err-text">{perr}</p>}<button className="btn block" disabled={pb || !pw.current || pw.password.length < 8} onClick={change}>{pb ? 'Changing…' : 'Change password'}</button></div>
    <Birthday user={user} setUser={setUser} /><Notify /><button className="btn block" onClick={onLogout}><LogOut className="ico" />Log out</button><DeleteAccount onDone={onLogout} /></div>;
}

function DeleteAccount({ onDone }) {
  const [open, setOpen] = useState(false), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async () => { setBusy(true); setErr('');
    try { await call('/api/customers/me/delete', { method: 'POST', body: JSON.stringify({ password: pw }), headers: { 'X-Customer-Token': localStorage.getItem(TK()) || '' } }); await stopNotifications().catch(() => {}); onDone(); }
    catch (e) { setErr(e.message); setBusy(false); } };
  if (!open) return <button className="btn ghost block" onClick={() => setOpen(true)}>Delete my account</button>;
  return <div className="card pad col" style={{ gap: 10 }}><b>Delete your account?</b><p className="muted" style={{ fontSize: 13.5 }}>Your name, email, phone, coins and rewards are removed. Past order records stay with the restaurant for its accounts. This cannot be undone.</p>
    <input className="input" type="password" autoComplete="current-password" aria-label="Your password" placeholder="Your password" value={pw} onChange={e => setPw(e.target.value)} />
    {err && <p role="alert" style={{ color: '#c0392b', fontSize: 13.5 }}>{err}</p>}
    <button className="btn block" disabled={busy || !pw} onClick={go}>{busy ? 'Deleting…' : 'Delete permanently'}</button><button className="btn ghost block" onClick={() => setOpen(false)}>Keep my account</button></div>;
}

function Birthday({ user, setUser }) {
  const [d, setD] = useState(''), [err, setErr] = useState('');
  const save = async () => { setErr(''); try { setUser(await call('/api/customers/me', { method: 'PUT', body: JSON.stringify({ name: user.name, birthday: d }), headers: { 'X-Customer-Token': localStorage.getItem(TK()) || '' } })); } catch (e) { setErr(e.message); } };
  return <div className="card pad col" style={{ gap: 8 }}><b>🎂 Free biryani on your birthday</b>
    {user.birthday ? <p className="muted" style={{ fontSize: 13.5 }}>{user.birthdayToday ? 'Happy birthday! Add a biryani to your cart and it is on the house today.' : 'Saved: ' + user.birthday.split('-').reverse().join('-') + '. Order on your birthday to get one biryani free.'}</p> : <>
      <p className="muted" style={{ fontSize: 13.5 }}>Enter your birth date to get one biryani free on your birthday. Save it at least 7 days before. It cannot be changed later.</p>
      <input className="input" type="date" aria-label="Birth date" value={d} max={new Date().toISOString().slice(0, 10)} onChange={e => setD(e.target.value)} />
      <button className="btn primary block" disabled={!d} onClick={save}>Save birth date</button></>}
    {err && <p role="alert" style={{ color: '#c0392b', fontSize: 13 }}>{err}</p>}</div>;
}
