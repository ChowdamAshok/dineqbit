import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle2, AlertCircle, Info, Lock, Inbox, Eye, EyeOff, KeyRound, MailCheck } from 'lucide-react';
import { call } from './api';

/* ---------- helpers ---------- */
export const cx = (...a) => a.filter(Boolean).join(' ');
export const inr = (n, d = 0) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });
export const num = (n) => Number(n || 0).toLocaleString('en-IN');
export const fmtDate = (t) => t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const fmtDT = (t) => t ? new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
export const fmtTime = (t) => t ? new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—';
export function timeAgo(t) { if (!t) return '—'; const s = Math.max(0, (Date.now() - new Date(t)) / 1000); if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return Math.floor(s / 86400) + ' d ago'; }
export function bytes(n) { if (n == null) return '—'; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0, v = Number(n); while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; } return (i ? v.toFixed(v < 10 ? 1 : 0) : v) + ' ' + u[i]; }
export function downloadText(name, text, type = 'text/csv') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
export const csv = (rows) => rows.map(r => r.map(c => { const s = String(c ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n');
export function useDebounced(v, ms = 250) { const [x, setX] = useState(v); useEffect(() => { const t = setTimeout(() => setX(v), ms); return () => clearTimeout(t); }, [v, ms]); return x; }
export function useTick(ms = 1000) { const [, s] = useState(0); useEffect(() => { const t = setInterval(() => s(x => x + 1), ms); return () => clearInterval(t); }, [ms]); }
export function useTheme(key = 'dq-theme', fallback = 'light') {
  const [t, setT] = useState(() => localStorage.getItem(key) || fallback);
  useEffect(() => { document.documentElement.dataset.theme = t; localStorage.setItem(key, t); }, [t]);
  return [t, () => setT(x => x === 'dark' ? 'light' : 'dark')];
}

/* ---------- toast + confirm (no provider needed) ---------- */
const bus = new EventTarget();
export const toast = (message, kind = 'ok') => bus.dispatchEvent(new CustomEvent('toast', { detail: { message, kind, id: Math.random() } }));
toast.err = (m) => toast(m, 'err'); toast.info = (m) => toast(m, 'info');
export function Toaster() {
  const [l, setL] = useState([]);
  useEffect(() => { const h = (e) => { const t = e.detail; setL(x => [...x.slice(-2), t]); setTimeout(() => setL(x => x.filter(y => y.id !== t.id)), 3800); }; bus.addEventListener('toast', h); return () => bus.removeEventListener('toast', h); }, []);
  return <div className="toasts" role="status" aria-live="polite">{l.map(t => <div key={t.id} className={'toast ' + t.kind}>{t.kind === 'err' ? <AlertCircle className="ico sm" /> : t.kind === 'info' ? <Info className="ico sm" /> : <CheckCircle2 className="ico sm" />}<span>{t.message}</span></div>)}</div>;
}
export const confirmBox = (message, opts = {}) => new Promise(res => bus.dispatchEvent(new CustomEvent('confirm', { detail: { message, opts, res } })));
export function ConfirmHost() {
  const [c, setC] = useState(null);
  useEffect(() => { const h = (e) => setC(e.detail); bus.addEventListener('confirm', h); return () => bus.removeEventListener('confirm', h); }, []);
  const done = (v) => { c.res(v); setC(null); };
  if (!c) return null;
  return <Modal open onClose={() => done(false)} title={c.opts.title || 'Are you sure?'} footer={<><button className="btn ghost" onClick={() => done(false)}>Cancel</button><button className={'btn ' + (c.opts.danger ? 'danger' : 'primary')} onClick={() => done(true)}>{c.opts.ok || 'Confirm'}</button></>}><p className="sub">{c.message}</p></Modal>;
}

/* ---------- overlays ---------- */
function useEsc(open, fn) { useEffect(() => { if (!open) return; const h = (e) => e.key === 'Escape' && fn(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [open, fn]); }
export function Modal({ open, onClose, title, children, footer, wide }) {
  useEsc(open, onClose); if (!open) return null;
  return createPortal(<div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className={cx('modal', wide && 'wide')} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-h"><h3>{title}</h3><button className="btn ghost icon sm" onClick={onClose} aria-label="Close"><X className="ico" /></button></div>
      <div className="modal-b">{children}</div>{footer && <div className="modal-f">{footer}</div>}
    </div></div>, document.body);
}
export function Drawer({ open, onClose, title, children, footer }) {
  useEsc(open, onClose); if (!open) return null;
  return createPortal(<div className="drawer-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="drawer" role="dialog" aria-modal="true" aria-label={title}>
    <div className="modal-h" style={{ paddingBottom: 12, borderBottom: '1px solid var(--line)' }}><h3>{title}</h3><button className="btn ghost icon sm" onClick={onClose} aria-label="Close"><X className="ico" /></button></div>
    <div className="modal-b" style={{ flex: 1 }}>{children}</div>{footer && <div className="modal-f" style={{ borderRadius: 0 }}>{footer}</div>}</div></div>, document.body);
}

/* ---------- small building blocks ---------- */
export const Badge = ({ tone, children, icon: Ic }) => <span className={cx('badge', tone)}>{Ic && <Ic className="ico sm" />}{children}</span>;
export const PageHead = ({ title, sub, children }) => <div className="page-h"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="row wrap">{children}</div></div>;
export const Field = ({ label, hint, children, style }) => <div className="field" style={style}>{label && <label>{label}</label>}{children}{hint && <span className="hint">{hint}</span>}</div>;
export const Switch = ({ on, onChange, label }) => <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={cx('switch', on && 'on')} onClick={() => onChange(!on)} />;
export const Tabs = ({ tabs, value, onChange }) => <div className="tabs" role="tablist">{tabs.map(t => { const [v, l] = Array.isArray(t) ? t : [t, t]; return <button key={v} role="tab" aria-selected={value === v} className={cx('tab', value === v && 'on')} onClick={() => onChange(v)}>{l}</button>; })}</div>;
export const Progress = ({ pct, tone }) => { const [w, setW] = useState(0); useEffect(() => { const t = setTimeout(() => setW(Math.min(100, Math.max(0, pct || 0))), 60); return () => clearTimeout(t); }, [pct]); return <div className={cx('prog', tone || (pct >= 100 ? 'err' : pct >= 85 ? 'warn' : ''))}><i style={{ width: w + '%' }} /></div>; };
export const Skeleton = ({ h = 16, w = '100%', style }) => <div className="sk" style={{ height: h, width: w, ...style }} />;
export const Empty = ({ icon: Ic = Inbox, title, hint, children }) => <div className="empty"><div className="e-ic"><Ic className="ico lg" /></div><h4>{title}</h4>{hint && <p>{hint}</p>}{children}</div>;
export const Locked = ({ title, text, action }) => <div className="lock page"><div className="l-ic"><Lock className="ico" /></div><div className="grow"><h4 style={{ fontSize: 16 }}>{title}</h4><p className="sub" style={{ margin: '4px 0 12px' }}>{text}</p>{action}</div></div>;
export const Kpi = ({ label, value, sub, icon: Ic, format, i = 0 }) => <div className="card kpi rise" style={{ '--i': i }}>{Ic && <div className="k-ic"><Ic className="ico" /></div>}<div className="k-l">{label}</div><div className="k-v"><CountUp value={value} format={format} /></div>{sub && <div className="k-s">{sub}</div>}</div>;
export function DataTable({ cols, rows, empty, rowKey = (r, i) => r.id ?? i, onRow }) {
  if (!rows.length) return <div className="card">{empty || <Empty title="Nothing here yet" />}</div>;
  return <div className="tbl-wrap"><table className="tbl"><thead><tr>{cols.map((c, i) => <th key={i} className={c.num ? 'num' : ''} style={c.w ? { width: c.w } : null}>{c.h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={rowKey(r, i)} onClick={onRow ? () => onRow(r) : undefined} style={onRow ? { cursor: 'pointer' } : null}>{cols.map((c, j) => <td key={j} className={c.num ? 'num' : ''}>{c.r(r, i)}</td>)}</tr>)}</tbody></table></div>;
}

/* ---------- numbers and charts ---------- */
export function CountUp({ value = 0, format = (v) => num(Math.round(v)), ms = 800 }) {
  const [v, setV] = useState(0); const from = useRef(0);
  useEffect(() => { const to = Number(value) || 0, a = from.current, t0 = performance.now(); let raf;
    const step = (t) => { const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3); setV(a + (to - a) * e); if (p < 1) raf = requestAnimationFrame(step); else from.current = to; };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); }, [value]);
  return <>{format(v)}</>;
}
export function AreaChart({ data, height = 190, format = num }) {
  const W = 640, H = height, L = 38, B = 24, T = 10, R = 8; const ref = useRef(null); const [len, setLen] = useState(1600); const [hi, setHi] = useState(null);
  const max = Math.max(1, ...data.map(d => d.value)); const nice = Math.ceil(max / 4 / Math.pow(10, Math.max(0, String(Math.ceil(max / 4)).length - 1))) * Math.pow(10, Math.max(0, String(Math.ceil(max / 4)).length - 1)) * 4 || 4;
  const x = (i) => L + (data.length < 2 ? 0 : i * (W - L - R) / (data.length - 1)), y = (v) => T + (H - T - B) * (1 - v / nice);
  const d = data.map((p, i) => { const X = x(i), Y = y(p.value); if (!i) return `M${X},${Y}`; const px = x(i - 1), py = y(data[i - 1].value), mx = (px + X) / 2; return `C${mx},${py} ${mx},${Y} ${X},${Y}`; }).join(' ');
  useEffect(() => { if (ref.current?.getTotalLength) setLen(Math.ceil(ref.current.getTotalLength()) + 4); }, [d]);
  const move = (e) => { const r = e.currentTarget.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; let b = 0, bd = 1e9; data.forEach((_, i) => { const dd = Math.abs(x(i) - px); if (dd < bd) { bd = dd; b = i; } }); setHi(b); };
  if (!data.length) return null; const step = Math.max(1, Math.ceil(data.length / 8));
  return <svg className="chart" viewBox={`0 0 ${W} ${H}`} onMouseMove={move} onMouseLeave={() => setHi(null)} role="img" aria-label="Trend chart">
    <defs><linearGradient id="ag" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--brand)" stopOpacity=".22" /><stop offset="1" stopColor="var(--brand)" stopOpacity="0" /></linearGradient></defs>
    {[0, 1, 2, 3, 4].map(i => { const v = nice * i / 4; return <g key={i}><line className="gl" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{format(v)}</text></g>; })}
    <path className="ar" d={`${d} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} />
    <path ref={ref} className="ln" d={d} style={{ '--len': len }} />
    {data.map((p, i) => i % step === 0 && <text key={i} x={x(i)} y={H - 6} textAnchor="middle">{p.label}</text>)}
    {hi != null && <g><line className="gl" x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} /><circle cx={x(hi)} cy={y(data[hi].value)} r="5" fill="var(--surface)" stroke="var(--brand)" strokeWidth="2.4" />
      <g transform={`translate(${Math.min(W - 118, Math.max(L, x(hi) - 52))},${Math.max(0, y(data[hi].value) - 46)})`}><rect width="104" height="38" rx="8" fill="var(--ink)" /><text x="52" y="16" textAnchor="middle" style={{ fill: 'var(--bg)', fontWeight: 700, fontSize: 12.5 }}>{format(data[hi].value)}</text><text x="52" y="30" textAnchor="middle" style={{ fill: 'var(--bg)', opacity: .7 }}>{data[hi].label}</text></g></g>}
  </svg>;
}
export function VBars({ data, height = 150, format = num }) {
  const max = Math.max(1, ...data.map(d => d.value));
  return <div className="vbars" style={{ '--h': height + 'px' }}>{data.map((d, i) => <div className="vb" key={i} title={d.label + ': ' + format(d.value)}><i style={{ height: Math.max(2, d.value / max * 100) + '%', '--i': i, background: d.color }} /><span>{d.label}</span></div>)}</div>;
}
export function HBars({ rows, format = num }) {
  const max = Math.max(1, ...rows.map(r => r.value));
  return <div>{rows.map((r, i) => <div className="hbar" key={i}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span><div className="t"><i style={{ width: (r.value / max * 100) + '%', '--i': i, background: r.color }} /></div><b className="mono">{r.text ?? format(r.value)}</b></div>)}</div>;
}
export function Donut({ parts, size = 150, center }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1; const [on, setOn] = useState(false); useEffect(() => { const t = setTimeout(() => setOn(true), 60); return () => clearTimeout(t); }, []);
  const R = 52, C = 2 * Math.PI * R; let acc = 0;
  return <div className="row" style={{ gap: 22 }}><svg width={size} height={size} viewBox="0 0 140 140" role="img"><circle cx="70" cy="70" r={R} fill="none" stroke="var(--sunken)" strokeWidth="16" />
    {parts.map((p, i) => { const f = p.value / total, off = acc; acc += f; return <circle key={i} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${on ? f * C : 0} ${C}`} strokeDashoffset={-off * C} transform="rotate(-90 70 70)" style={{ transition: `stroke-dasharray 1s var(--ease) ${i * .12}s` }} />; })}
    {center && <text x="70" y="75" textAnchor="middle" style={{ fontFamily: 'var(--display)', fontSize: 20, fontWeight: 700, fill: 'var(--ink)' }}>{center}</text>}</svg>
    <div className="col" style={{ gap: 6 }}>{parts.map((p, i) => <div className="row" key={i} style={{ fontSize: 13.5 }}><span className="dot" style={{ color: p.color }} /><span className="sub">{p.label}</span><b className="mono">{Math.round(p.value / total * 100)}%</b></div>)}</div></div>;
}
export const kf = (v) => v >= 1e5 ? '₹' + (v / 1e5).toFixed(1).replace(/\.0$/, '') + 'L' : v >= 1000 ? '₹' + (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : '₹' + Math.round(v);

/* ---------- password field with a show / hide eye ---------- */
export function PasswordInput({ value, onChange, placeholder, autoComplete = 'current-password', onKeyDown, required, minLength, autoFocus }) {
  const [show, setShow] = useState(false);
  return <div className="pw"><input aria-label="Password" className="input" type={show ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} onKeyDown={onKeyDown} required={required} minLength={minLength} autoFocus={autoFocus} />
    <button type="button" className="pw-eye" onClick={() => setShow(v => !v)} aria-label={show ? 'Hide password' : 'Show password'} title={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff className="ico sm" /> : <Eye className="ico sm" />}</button></div>;
}

/* ---------- forgot password: email -> 6-digit code -> new password ---------- */
export function ForgotModal({ scope = 'staff', initialEmail = '', onClose }) {
  const [step, setStep] = useState(1), [email, setEmail] = useState(initialEmail), [code, setCode] = useState(''), [pw, setPw] = useState(''), [info, setInfo] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const who = scope === 'customer' ? 'Please ask the restaurant staff to help you.' : 'Please ask your restaurant admin (or the platform owner) to reset your password.';
  const send = async () => { setBusy(true); setErr(''); try { const r = await call('/api/password/forgot', { method: 'POST', body: JSON.stringify({ email, scope: scope === 'customer' ? 'CUSTOMER' : 'STAFF' }) }); setInfo(r); setStep(r.emailEnabled || r.dev ? 2 : 3); } catch (e) { setErr(e.message); } setBusy(false); };
  const save = async () => { setBusy(true); setErr(''); try { await call('/api/password/reset', { method: 'POST', body: JSON.stringify({ email, code, password: pw, scope: scope === 'customer' ? 'CUSTOMER' : 'STAFF' }) }); toast('Password changed. You can log in now.'); onClose(); } catch (e) { setErr(e.message); } setBusy(false); };
  return <Modal open onClose={onClose} title="Reset your password" footer={step === 1 ? <><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !email.includes('@')} onClick={send}>{busy ? 'Sending…' : 'Send code'}</button></>
      : step === 2 ? <><button className="btn ghost" onClick={() => { setStep(1); setErr(''); }}>Back</button><button className="btn primary" disabled={busy || code.length < 6 || pw.length < 8} onClick={save}>{busy ? 'Saving…' : 'Change password'}</button></> : <button className="btn primary" onClick={onClose}>OK</button>}>
    {step === 1 && <div className="col" style={{ gap: 14 }}><p className="sub">Enter the email you signed up with. We will send a 6-digit code.</p><Field label="Email"><input aria-label="Email" className="input" type="email" autoFocus value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && email.includes('@') && send()} /></Field>{err && <p className="err-text">{err}</p>}</div>}
    {step === 2 && <div className="col" style={{ gap: 14 }}><div className="row" style={{ gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 10, background: 'var(--brand-soft)', color: 'var(--ink)' }}><MailCheck className="ico" style={{ color: 'var(--brand)', marginTop: 2 }} /><span style={{ fontSize: 14 }}>{info?.emailEnabled ? <>If <b>{email}</b> has an account, we sent a 6-digit code. It works for 15 minutes.</> : <>Email is not set up on this server yet. While testing, the code is printed in the <b>backend terminal</b> (look for “[DEV ONLY] Password reset code”).</>}</span></div>
      <Field label="6-digit code"><input className="input" inputMode="numeric" maxLength={6} autoFocus value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} style={{ letterSpacing: '.4em', fontSize: 20, textAlign: 'center' }} /></Field>
      <Field label="New password" hint="8 or more characters"><PasswordInput value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" /></Field>{err && <p className="err-text">{err}</p>}</div>}
    {step === 3 && <div className="col" style={{ gap: 10 }}><div className="row" style={{ gap: 10 }}><KeyRound className="ico" style={{ color: 'var(--warn)' }} /><b>Password reset by email isn't set up yet</b></div><p className="sub">{who}</p></div>}</Modal>;
}
