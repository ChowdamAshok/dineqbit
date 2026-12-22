import { useEffect, useState } from 'react';
import { Plus, Check, X, Banknote, Undo2, IndianRupee } from 'lucide-react';
import { PageHead, Modal, Field, Badge, Empty, Tabs, Kpi, DataTable, inr, fmtDT, toast } from '../ui';
import { oid } from '../lib';

const TONE = { REQUESTED: 'warn', APPROVED: 'info', REFUNDED: 'ok', REJECTED: 'err' }, LABEL = { REQUESTED: 'Requested', APPROVED: 'Approved', REFUNDED: 'Refunded', REJECTED: 'Rejected' };

/** Start a refund for a paid order. Used here and from the Orders page. */
export function NewRefund({ c, order, onClose, onDone }) {
  const { A, orders } = c; const [id, setId] = useState(''), [amount, setAmount] = useState(''), [reason, setReason] = useState(''), [busy, setBusy] = useState(false);
  const o = order || orders.find(x => String(x.id) === String(id));
  useEffect(() => { if (order) { setId(order.id); setAmount(order.total); setReason(''); } }, [order]);
  const open = !!order || onDone;
  const save = async () => { setBusy(true); try { await A('/api/refunds', { method: 'POST', body: JSON.stringify({ orderId: +(order?.id || id), amount: +amount, reason }) }); toast('Refund request created'); onClose(); onDone && onDone(); } catch (e) { toast.err(e.message); } setBusy(false); };
  return <Modal open={!!order || !!onDone && c.__open} onClose={onClose} title="Refund an order" footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !o || !(+amount > 0)} onClick={save}>{busy ? 'Saving…' : 'Create refund'}</button></>}>
    <div className="col" style={{ gap: 14 }}>{!order && <Field label="Paid order"><select className="select" value={id} onChange={e => { setId(e.target.value); const x = orders.find(y => String(y.id) === e.target.value); setAmount(x ? x.total : ''); }}><option value="">Choose an order</option>{orders.filter(x => x.paid && x.total > 0).slice(0, 60).map(x => <option key={x.id} value={x.id}>{oid(x)} · Table {x.tableNo} · {inr(x.total)}</option>)}</select></Field>}
      {order && <p className="sub">{oid(order)} · Table {order.tableNo} · paid {inr(order.total)}</p>}
      <Field label="Refund amount (₹)" hint={o ? 'Up to ' + inr(o.total) + ' (minus anything already refunded)' : ''}><input className="input" type="number" min="1" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="Reason"><input className="input" maxLength={200} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Dish was cold, wrong item delivered" /></Field></div></Modal>;
}
export default function Refunds({ c }) {
  const { A, orders, setBadges } = c; const [list, setList] = useState(null), [tab, setTab] = useState('open'), [pick, setPick] = useState(null), [mode, setMode] = useState(null), [method, setMethod] = useState('UPI'), [note, setNote] = useState(''), [newOpen, setNewOpen] = useState(false);
  const load = () => A('/api/refunds').then(l => { setList(l); setBadges(b => ({ ...b, refunds: l.filter(r => r.status === 'REQUESTED').length })); }).catch(e => toast.err(e.message)); useEffect(() => { load(); }, []);
  const L = list || [], shown = L.filter(r => tab === 'open' ? ['REQUESTED', 'APPROVED'].includes(r.status) : tab === 'done' ? ['REFUNDED', 'REJECTED'].includes(r.status) : true);
  const go = async () => { try { await A(`/api/refunds/${pick.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: mode, note, method }) }); toast('Refund ' + LABEL[mode].toLowerCase()); setPick(null); load(); } catch (e) { toast.err(e.message); } };
  const start = (r, m) => { setPick(r); setMode(m); setNote(''); };
  return <><PageHead title="Refunds" sub="Review, approve and track money going back to guests"><Tabs tabs={[['open', 'Needs action'], ['done', 'Closed'], ['all', 'All']]} value={tab} onChange={setTab} /><button className="btn primary" onClick={() => setNewOpen(true)}><Plus className="ico sm" />New refund</button></PageHead>
    <div className="grid g3" style={{ marginBottom: 14 }}><Kpi i={0} icon={Undo2} label="Waiting for a decision" value={L.filter(r => r.status === 'REQUESTED').length} /><Kpi i={1} icon={Check} label="Approved, to pay" value={L.filter(r => r.status === 'APPROVED').reduce((s, r) => s + r.amount, 0)} format={v => inr(v)} /><Kpi i={2} icon={IndianRupee} label="Refunded so far" value={L.filter(r => r.status === 'REFUNDED').reduce((s, r) => s + r.amount, 0)} format={v => inr(v)} /></div>
    <DataTable rows={shown} empty={<Empty icon={Undo2} title="No refunds here" hint="Refund requests appear when a paid order is cancelled, or when you create one." />} cols={[{ h: 'Order', r: r => <b>{oid(r.orderId)}</b> }, { h: 'Amount', num: true, r: r => inr(r.amount) }, { h: 'Reason', r: r => <span className="sub">{r.reason || '—'}{r.requestedBy === 'SYSTEM' && <Badge>Auto</Badge>}</span> }, { h: 'Status', r: r => <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge> }, { h: 'Requested', r: r => fmtDT(r.createdAt) },
      { h: '', r: r => <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>{r.status === 'REQUESTED' && <><button className="btn sm primary" onClick={() => start(r, 'APPROVED')}><Check className="ico sm" />Approve</button><button className="btn sm outline-danger" onClick={() => start(r, 'REJECTED')}><X className="ico sm" />Reject</button></>}{r.status === 'APPROVED' && <button className="btn sm primary" onClick={() => start(r, 'REFUNDED')}><Banknote className="ico sm" />Mark refunded</button>}{r.method && <span className="muted" style={{ fontSize: 12.5 }}>{r.method}</span>}</div> }]} />
    <Modal open={!!pick} onClose={() => setPick(null)} title={mode === 'APPROVED' ? 'Approve refund' : mode === 'REJECTED' ? 'Reject refund' : 'Mark as refunded'} footer={<><button className="btn ghost" onClick={() => setPick(null)}>Back</button><button className={'btn ' + (mode === 'REJECTED' ? 'danger' : 'primary')} onClick={go}>Confirm</button></>}>
      {pick && <div className="col" style={{ gap: 14 }}><p className="sub">{oid(pick.orderId)} · {inr(pick.amount)}{pick.reason ? ' · ' + pick.reason : ''}</p>
        {mode === 'REFUNDED' && <Field label="How was it refunded?"><div className="tabs">{['UPI', 'Bank', 'Cash'].map(m => <button key={m} className={'tab' + (method === m ? ' on' : '')} onClick={() => setMethod(m)}>{m}</button>)}</div></Field>}
        <Field label="Note (optional)"><input className="input" maxLength={200} value={note} onChange={e => setNote(e.target.value)} placeholder={mode === 'REFUNDED' ? 'UPI reference or any detail' : 'Visible to your team'} /></Field></div>}</Modal>
    <NewRefund key={String(newOpen)} c={{ ...c, __open: newOpen }} order={null} onDone={() => { load(); }} onClose={() => setNewOpen(false)} /></>;
}
