import { useEffect, useState } from 'react';
import { call, money } from './api';
import { TK } from './session';
import { receipt } from './receipt';
export default function History({ cfg, name }) {
  const [l, set] = useState([]), [open, setOpen] = useState(null);
  useEffect(() => { call('/api/customers/me/orders', { headers: { 'X-Customer-Token': localStorage.getItem(TK()) || '' } }).then(set).catch(() => {}); }, []);
  return <div className="card pad" style={{ marginTop: 14 }}><h3>Your order history</h3>{!l.length && <p className="muted">No past orders yet.</p>}
    {l.map(o => <div key={o.id} style={{ marginTop: 8 }}>
      <button type="button" className="btn block" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)}>{new Date(o.createdAt).toLocaleDateString('en-IN')} · {money(o.total)} · {o.status}</button>
      {open === o.id && <div style={{ padding: 10 }}>
        <div className="muted">Order #{o.id} · Table {o.tableNo} · {new Date(o.createdAt).toLocaleTimeString('en-IN')}</div>
        {o.items.map((i, n) => <div key={n}>{i.qty} × {i.name}</div>)}
        <p><b>Total {money(o.total)}</b> · {o.payMethod} · {o.paid ? 'Paid' : 'Not paid'}</p>
        <button type="button" className="btn primary sm" onClick={() => receipt(o, name, cfg)}>Download receipt</button></div>}
    </div>)}</div>;
}
