import { useEffect, useState } from 'react';
import { call, money } from './api';
import { TK } from './session';
export default function History() { const [l, set] = useState([]);
  useEffect(() => { call('/api/customers/me/orders', { headers: { 'X-Customer-Token': localStorage.getItem(TK()) || '' } }).then(set).catch(() => {}); }, []);
  return <div className="card pad" style={{ marginTop: 14 }}><h3>Your order history</h3>{!l.length && <p className="muted">No past orders yet.</p>}{l.map(o => <div key={o.id} style={{ padding: '10px 0', borderTop: '1px solid var(--line, #ddd)' }}><b>{new Date(o.createdAt).toLocaleDateString('en-IN')} · {money(o.total)}</b><div className="muted">{o.items.map(i => i.qty + '× ' + i.name).join(', ')} · {o.status}</div></div>)}</div>; }
