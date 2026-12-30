import { useEffect, useRef, useState } from 'react';
import { Armchair, BellRing, ChefHat, Phone, Receipt, User, UserX, Users } from 'lucide-react';
import { PageHead, Drawer, Empty, Skeleton, confirmBox, inr, useTick } from '../ui';
import { oid } from '../lib';
import './floor.css';

const COOKING = ['NEW', 'ACCEPTED', 'PREPARING', 'READY'];
const STATES = { call: ['Needs you', BellRing], bill: ['Bill due', Receipt], food: ['Ordering', ChefHat], seated: ['Seated', Users], free: ['Free', Armchair] };
const REQ = { WAITER: 'Waiter', STAFF: 'Staff', WATER: 'Water', BILL: 'Bill' };
const since = (t) => { const m = Math.max(0, Math.floor((Date.now() - new Date(t)) / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };

export default function Floor({ c }) {
  const { A, tt } = c, [rows, setRows] = useState(null), [sel, setSel] = useState(null), [filter, setFilter] = useState('all'), [live, setLive] = useState(true);
  const busy = useRef(false), again = useRef(false);
  const load = async () => {
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    try { setRows(await A('/api/floor')); setLive(true); } catch { setLive(false); }
    busy.current = false; if (again.current) { again.current = false; load(); }
  };
  // instant refresh when the server announces a change; polling is only the safety net
  useEffect(() => { load(); const i = setInterval(() => !document.hidden && load(), 4000); window.addEventListener('dq-live', load); return () => { clearInterval(i); window.removeEventListener('dq-live', load); }; }, []);
  useEffect(() => { load(); }, [c.orders, c.reqs]);
  useTick(15000);

  const tables = (rows || []).map(r => {
    const orders = (c.orders || []).filter(o => o.tableNo === r.table && o.status !== 'CANCELLED' && (COOKING.includes(o.status) || (!o.paid && Date.now() - new Date(o.createdAt) < 6 * 3600000)));
    const calls = (c.reqs || []).filter(q => q.tableNo === r.table && !q.done);
    const due = orders.filter(o => !o.paid).reduce((s, o) => s + Number(o.total || 0), 0);
    const state = calls.length ? 'call' : orders.some(o => COOKING.includes(o.status)) ? 'food' : due > 0 ? 'bill' : r.occupied ? 'seated' : 'free';
    const first = orders.map(o => o.createdAt).sort()[0];
    return { ...r, orders, calls, due, state, first };
  });
  const count = (s) => tables.filter(t => t.state === s).length;
  const shown = tables.filter(t => filter === 'all' || t.state === filter);
  const cur = tables.find(t => t.table === sel);
  const act = async (path, method, ok) => { try { await A(path, { method }); if (ok) tt(ok); c.reload?.(); load(); } catch (e) { tt.err(e.message); } };
  const toggle = async (t) => {
    if (t.occupied && t.due > 0 && !await confirmBox(`Table ${t.table} still has ${inr(t.due)} unpaid. Mark it free anyway?`)) return;
    act(`/api/floor/${t.table}?occupied=${!t.occupied}`, 'PUT');
  };

  return <>
    <PageHead title="Tables" sub="Your floor, updated as it happens"><span className={'fl-live' + (live ? '' : ' off')}><i />{live ? 'Live' : 'Reconnecting'}</span></PageHead>
    <div className="fl-stats">
      <div><small>Occupancy</small><b>{tables.length ? Math.round(100 * (tables.length - count('free')) / tables.length) : 0}%</b></div>
      <div><small>Guests online</small><b>{tables.reduce((s, t) => s + t.people.length, 0)}</b></div>
      <div><small>Unpaid</small><b>{inr(tables.reduce((s, t) => s + t.due, 0))}</b></div>
      <div className={count('call') ? 'hot' : ''}><small>Calls waiting</small><b>{tables.reduce((s, t) => s + t.calls.length, 0)}</b></div>
    </div>
    <div className="fl-filters">{[['all', 'All', tables.length], ...Object.entries(STATES).map(([k, [label]]) => [k, label, count(k)])].map(([k, label, n]) =>
      <button key={k} className={(filter === k ? 'on ' : '') + 'fl-' + k} onClick={() => setFilter(k)}>{k !== 'all' && <i />}{label}<span>{n}</span></button>)}</div>

    {!rows ? <div className="fl-grid">{[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} h={170} />)}</div>
      : !shown.length ? <Empty icon={Armchair} title={tables.length ? 'No tables in this state' : 'No tables yet'} hint={tables.length ? 'Choose another filter.' : 'Set your table count on the QR codes page.'} />
      : <div className="fl-grid">{shown.map((t, i) => { const [label, Icon] = STATES[t.state]; return (
        <button key={t.table} className={'fl-card fl-' + t.state} style={{ animationDelay: Math.min(i, 12) * 30 + 'ms' }} onClick={() => setSel(t.table)}>
          <div className="fl-top"><em key={t.state}><Icon size={13} />{label}</em>{t.first && <time>{since(t.first)}</time>}</div>
          <div className="fl-table">{[0, 1, 2, 3].map(n => <s key={n} className={n < t.people.length ? 'on' : ''} />)}<div><small>Table</small><b>{t.table}</b></div></div>
          <div className="fl-bottom"><span><Users size={14} />{t.people.length}</span><strong>{t.due > 0 ? inr(t.due) : t.orders.length ? 'Paid' : ''}</strong></div>
        </button>); })}</div>}

    <Drawer open={!!cur} onClose={() => setSel(null)} title={cur ? 'Table ' + cur.table : ''}
      footer={cur && <button className={'btn block' + (cur.occupied ? '' : ' primary')} onClick={() => toggle(cur)}>{cur.occupied ? 'Mark as free' : 'Mark as occupied'}</button>}>
      {cur && <div className="fl-detail">
        {cur.calls.map(q => <div key={q.id} className="fl-item fl-alert"><BellRing size={18} /><b>{REQ[q.type] || q.type} requested</b><button className="btn sm primary" onClick={() => act(`/api/requests/${q.id}/done`, 'PATCH', 'Marked done')}>Done</button></div>)}
        <h4>Orders</h4>
        {!cur.orders.length && <p className="muted">No open orders.</p>}
        {cur.orders.map(o => <div key={o.id} className="fl-order">
          <div className="fl-row"><b>{oid(o)}</b><span className="fl-tag">{o.status}</span><strong>{inr(o.total)}</strong></div>
          {(o.items || []).map((l, i) => <div key={i} className="fl-line"><span>{l.qty} × {l.name}</span></div>)}
          {o.paid ? <small className="fl-paid">Paid</small> : <button className="btn sm" onClick={async () => { if (await confirmBox(`Mark ${inr(o.total)} as paid?`)) act(`/api/orders/${o.id}/paid?value=true`, 'PATCH', 'Payment recorded'); }}>Mark paid</button>}
        </div>)}
        <h4>Guests</h4>
        {!cur.people.length && <p className="muted">Nobody has scanned in.</p>}
        {cur.people.map((p) => <div key={p.pid} className="fl-item">{p.name ? <User size={18} /> : <UserX size={18} />}
          <div><b>{p.name || 'Guest (not logged in)'}</b><small><i className={p.ago < 45 ? 'fl-dot on' : 'fl-dot'} />{p.ago < 45 ? 'Active now' : 'Idle'}{p.email ? ' · ' + p.email : ''}</small></div>
          {p.phone ? <a className="btn sm" href={'tel:' + p.phone} aria-label={'Call ' + p.name}><Phone size={14} /></a> : <button className="btn sm" onClick={() => act(`/api/floor/${cur.table}/call/${p.pid}`, 'POST', 'Message sent')}>Message</button>}</div>)}
      </div>}
    </Drawer>
  </>;
}
