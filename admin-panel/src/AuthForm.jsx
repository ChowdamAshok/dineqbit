import { useState } from 'react';
import { ChefHat, ShieldCheck, BarChart3, CalendarDays } from 'lucide-react';
import { call } from './api';
import { Field, PasswordInput, ForgotModal } from './ui';

export default function AuthForm({ note, onAuth }) {
  const [f, setF] = useState({ email: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [forgot, setForgot] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { onAuth(await call('/api/staff/login', { method: 'POST', body: JSON.stringify({ ...f, panel: 'admin' }) })); } catch (x) { setErr(x.message); } setBusy(false); };
  return <div className="login-wrap"><div className="login-art"><div className="row" style={{ gap: 12 }}><div className="brand" style={{ padding: 0 }}><div className="mark" style={{ background: '#fff', color: 'var(--brand)' }}>D</div><b style={{ fontSize: 20 }}>DineQbit</b></div></div>
    <div><h1 className="display">Run your restaurant with calm.</h1><p>Orders, menu, bookings and reports in one clean place.</p></div>
    <div className="feat"><span><ChefHat className="ico" />Live orders straight to the kitchen</span><span><CalendarDays className="ico" />Reservations, coupons and refunds</span><span><BarChart3 className="ico" />Sales and customer insights</span><span><ShieldCheck className="ico" />Secure, backed-up and monitored</span></div></div>
    <div className="login-form"><form onSubmit={submit}><div><h2>Admin sign in</h2><p className="sub" style={{ marginTop: 4 }}>Welcome back. Sign in to manage your restaurant.</p></div>
      <Field label="Email"><input className="input" type="email" autoComplete="username" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required /></Field>
      <Field label="Password"><PasswordInput value={f.password} onChange={e => setF({ ...f, password: e.target.value })} required /></Field><button type="button" className="linkbtn" style={{ alignSelf: 'flex-end', marginTop: -8 }} onClick={() => setForgot(true)}>Forgot password?</button>
      {(err || note) && <p className="err-text">{err || note}</p>}
      <button className="btn primary lg block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="muted center" style={{ fontSize: 13, textAlign: 'center' }}>Admin accounts are issued by DineQbit for each restaurant.</p></form></div>{forgot && <ForgotModal scope="staff" initialEmail={f.email} onClose={() => setForgot(false)} />}</div>;
}
