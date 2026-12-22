import { useEffect, useState } from 'react';
import { Check, X, IndianRupee, Users, AlertTriangle, CalendarClock, Settings2 } from 'lucide-react';
import PlanMatrix from './PlanMatrix';
import { PageHead, Kpi, Modal, Field, Badge, DataTable, Tabs, VBars, Donut, Empty, inr, num, fmtDate, toast } from '../ui';

const label = (p) => p[0] + p.slice(1).toLowerCase(), STONE = { ACTIVE: 'ok', EXPIRING: 'warn', EXPIRED: 'err', FREE: '' };
export function SubModal({ c, r, onClose, onSaved }) {
  const { A, reload } = c; const [plans, setPlans] = useState([]), [f, setF] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { A('/api/platform/plans').then(d => setPlans(d.plans)).catch(() => {}); }, []);
  useEffect(() => { if (r) setF({ plan: r.plan || 'FREE', cycle: r.cycle || 'MONTHLY', expiresAt: '', recordPayment: true, amount: '', method: 'UPI', reference: '', notes: '' }); }, [r]);
  if (!r || !f) return null; const p = plans.find(x => x.id === f.plan), price = p ? (f.cycle === 'YEARLY' ? p.yearly : p.monthly) : 0, set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => { setBusy(true); try { await A(`/api/platform/restaurants/${r.id}/subscription`, { method: 'PUT', body: JSON.stringify({ ...f, amount: f.amount === '' ? null : +f.amount }) }); toast('Subscription updated for ' + r.name); onClose(); reload(); onSaved && onSaved(); } catch (e) { toast.err(e.message); } setBusy(false); };
  return <Modal open onClose={onClose} wide title={'Plan · ' + r.name} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save plan'}</button></>}>
    <div className="grid g2" style={{ gap: 14 }}><Field label="Plan"><select className="select" value={f.plan} onChange={set('plan')}>{plans.map(x => <option key={x.id} value={x.id}>{x.name} {x.monthly ? '· ' + inr(x.monthly) + '/mo' : '· Free'}</option>)}</select></Field>
      <Field label="Billing"><Tabs tabs={[['MONTHLY', 'Monthly'], ['YEARLY', 'Yearly']]} value={f.cycle} onChange={v => setF({ ...f, cycle: v })} /></Field>
      {f.plan !== 'FREE' && <><Field label="Valid until" hint="Leave empty to add one billing period (extends from the current expiry when renewing the same plan)"><input className="input" type="date" value={f.expiresAt} onChange={set('expiresAt')} /></Field>
        <Field label="Payment"><label className="row" style={{ gap: 10, height: 42 }}><input type="checkbox" checked={f.recordPayment} onChange={e => setF({ ...f, recordPayment: e.target.checked })} />Record a payment of <b>{inr(f.amount === '' ? price : +f.amount)}</b></label></Field>
        {f.recordPayment && <><Field label="Amount received (₹)" hint={'List price ' + inr(price)}><input className="input" type="number" min="0" placeholder={String(price)} value={f.amount} onChange={set('amount')} /></Field><Field label="Method"><select className="select" value={f.method} onChange={set('method')}>{['UPI', 'Bank transfer', 'Cash', 'Card', 'Complimentary'].map(m => <option key={m}>{m}</option>)}</select></Field><Field label="Reference" style={{ gridColumn: '1 / -1' }}><input className="input" maxLength={60} value={f.reference} onChange={set('reference')} placeholder="UPI reference or invoice number" /></Field></>}</>}
      <Field label="Internal notes" style={{ gridColumn: '1 / -1' }}><input className="input" maxLength={500} value={f.notes} onChange={set('notes')} /></Field></div>
    {r.plan && r.expiresAt && <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Currently on {label(r.plan)} until {fmtDate(r.expiresAt)}.</p>}</Modal>;
}
export default function Subscriptions({ c }) {
  const { A, ov } = c; const [subs, setSubs] = useState(null), [pay, setPay] = useState([]), [pl, setPl] = useState(null), [edit, setEdit] = useState(null);
  const load = () => { A('/api/platform/subscriptions').then(setSubs); A('/api/platform/payments').then(setPay); }; useEffect(() => { load(); A('/api/platform/plans').then(setPl); }, []);
  const S = subs || [], months = {}; pay.forEach(p => { const k = new Date(p.createdAt).toISOString().slice(0, 7); months[k] = (months[k] || 0) + p.amount; });
  const mser = Object.entries(months).sort().slice(-8).map(([k, v]) => ({ label: new Date(k + '-01').toLocaleDateString('en-GB', { month: 'short' }), value: v }));
  const rows = pl ? Object.keys(pl.featureLabels).filter(k => !['reports_advanced', 'analytics_advanced'].includes(k)) : [];
  const word = (p, k) => k === 'reports_basic' ? (p.features.includes('reports_advanced') ? 'Advanced' : 'Basic') : k === 'analytics_basic' ? (p.features.includes('analytics_advanced') ? 'Advanced' : p.features.includes(k) ? 'Basic' : null) : null;
  return <><PageHead title="Subscriptions" sub="Plans, billing cycles, expiry and payments" />
    <div className="grid g4" style={{ marginBottom: 14 }}><Kpi i={0} icon={IndianRupee} label="Monthly recurring revenue" value={ov.mrr} format={v => inr(Math.round(v))} /><Kpi i={1} icon={Users} label="Paying restaurants" value={ov.paying} /><Kpi i={2} icon={CalendarClock} label="Expiring in 7 days" value={ov.expiring.filter(x => x.status === 'EXPIRING').length} /><Kpi i={3} icon={AlertTriangle} label="Expired" value={ov.expired} /></div>
    <h3 style={{ margin: '0 2px 10px' }}>Restaurants</h3>
    <DataTable rows={S} empty={<Empty title="No restaurants yet" />} cols={[{ h: 'Restaurant', r: r => <b>{r.name}</b> }, { h: 'Plan', r: r => <span className={'pchip ' + r.plan}>{label(r.plan)}</span> }, { h: 'Billing', r: r => r.plan === 'FREE' ? '—' : r.cycle === 'YEARLY' ? 'Yearly' : 'Monthly' }, { h: 'Status', r: r => <Badge tone={STONE[r.status]}>{r.status === 'FREE' ? 'Free' : r.status === 'EXPIRING' ? 'Expiring · ' + r.daysLeft + 'd' : label(r.status)}</Badge> }, { h: 'Expires', r: r => r.expiresAt ? fmtDate(r.expiresAt) : '—' },
      { h: 'MRR', num: true, r: r => r.mrr ? inr(r.mrr) : '—' }, { h: 'Last payment', r: r => r.lastPayment ? <span>{inr(r.lastPayment.amount)} <span className="muted">· {fmtDate(r.lastPayment.at)}</span></span> : <span className="muted">—</span> }, { h: '', r: r => <button className="btn sm" onClick={() => setEdit(r)}><Settings2 className="ico sm" />Manage</button> }]} />
    <div className="grid g2" style={{ margin: '20px 0' }}><div className="card pad"><div className="card-h"><h3>Revenue received</h3><span className="muted" style={{ fontSize: 13 }}>by month</span></div>{mser.length ? <VBars data={mser} height={150} format={inr} /> : <p className="muted">No payments recorded yet.</p>}</div>
      <div className="card pad"><div className="card-h"><h3>Recent payments</h3></div><div className="col" style={{ gap: 8 }}>{pay.slice(0, 6).map(p => <div key={p.id} className="row between" style={{ fontSize: 14 }}><span><b>{p.restaurant}</b> <span className="muted">· {label(p.plan)} {p.cycle.toLowerCase()} · {p.method}</span></span><b className="mono">{inr(p.amount)}</b></div>)}{!pay.length && <p className="muted">Nothing yet.</p>}</div></div></div>
    <PlanMatrix A={A} pl={pl} setPl={setPl} />
    <SubModal c={c} r={edit} onClose={() => setEdit(null)} onSaved={load} /></>;
}
