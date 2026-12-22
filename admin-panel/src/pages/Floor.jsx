import { useEffect, useState } from 'react';
import { User, UserX } from 'lucide-react';
import { PageHead } from '../ui';
export default function Floor({ c }) {
  const { A, tt } = c, [rows, setRows] = useState([]), [sel, setSel] = useState(null);
  const load = () => A('/api/floor').then(setRows).catch(e => tt.err(e.message));
  useEffect(() => { load(); const i = setInterval(load, 8000); return () => clearInterval(i); }, []);
  const toggle = async (r) => { try { await A(`/api/floor/${r.table}?occupied=${!r.occupied}`, { method: 'PUT' }); load(); } catch (e) { tt.err(e.message); } };
  const cur = rows.find(r => r.table === sel);
  return <><PageHead title="Tables" sub={`${rows.filter(r => r.occupied).length} occupied · ${rows.filter(r => !r.occupied).length} empty`} />
    <div className="grid g3">{rows.map(r => <div key={r.table} className="card pad col" style={{ gap: 8, borderTop: '4px solid ' + (r.occupied ? '#c2562f' : '#2f8f5b') }}>
      <b>Table {r.table} · {r.people.length} member(s)</b>
      <button className={'btn' + (r.occupied ? ' primary' : '')} onClick={() => toggle(r)}>{r.occupied ? 'Occupied: tap to make empty' : 'Empty: tap to occupy'}</button>
      {r.people.length > 0 && <button className="btn sm" onClick={() => setSel(r.table)}>{r.people.map((p, i) => p.name ? <User key={i} className="ico sm" /> : <UserX key={i} className="ico sm" />)} View people</button>}</div>)}</div>
    {cur && cur.occupied && <div className="card pad col" style={{ gap: 10, marginTop: 14 }}><div className="row between"><h3>Table {cur.table}</h3><button className="btn sm" onClick={() => setSel(null)}>Close</button></div>
      {cur.people.map((p, i) => p.name ? <div key={i} className="row" style={{ gap: 10 }}><User className="ico" /><div><b>{p.name}</b><div className="muted">{p.email}</div>{p.phone ? <a href={'tel:' + p.phone}>{p.phone}</a> : <span className="muted">No phone number</span>}</div></div>
        : <div key={i} className="row" style={{ gap: 10 }}><UserX className="ico" /><span>Not logged in</span><button className="btn sm" onClick={async () => { try { await A(`/api/floor/${cur.table}/call/${p.pid}`, { method: 'POST' }); tt('Message sent'); } catch (e) { tt.err(e.message); } }}>Call to talk</button></div>)}</div>}</>;
}
