import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Timer, Lock, Eye, EyeOff, Search } from 'lucide-react';
import { PageHead, Modal, Field, Badge, Empty, Progress, inr, confirmBox, toast } from '../ui';
import { emoji } from '../lib';

const BASE_CATS = ['Starters', 'Main Course', 'Breads', 'Drinks', 'Desserts'], blank = { name: '', category: '', price: '', imageUrl: '', offerPercent: '', description: '', veg: null, prepMinutes: '', station: '' };
const Veg = ({ v }) => v == null ? null : <span className={'vdot' + (v ? '' : ' nv')} />;
export default function MenuPage({ c }) {
  const { menu, A, reload, feat, has, go } = c; const [ed, setEd] = useState(null), [newCat, setNewCat] = useState(false), [busy, setBusy] = useState(false), [q, setQ] = useState('');
  const cats = useMemo(() => [...new Set([...BASE_CATS, ...menu.map(m => m.category).filter(Boolean)])], [menu]), stations = useMemo(() => [...new Set(menu.map(m => m.station).filter(Boolean))], [menu]);
  const lim = feat?.limits?.menu ?? -1, multi = has('multi_kitchen');
  const save = async (item) => { setBusy(true); try { await A('/api/menu', { method: 'POST', body: JSON.stringify(item) }); toast('Menu saved'); setEd(null); reload(true); } catch (e) { toast.err(e.message); } setBusy(false); };
  const submit = () => { const e = ed; if (!e.name.trim() || e.price === '' || !e.category.trim()) { toast.err('Add a name, category and price'); return; }
    save({ ...e, name: e.name.trim(), price: +e.price, offerPercent: Math.min(90, Math.max(0, +e.offerPercent || 0)), prepMinutes: e.prepMinutes ? Math.min(180, Math.max(1, +e.prepMinutes)) : null, station: multi && e.station ? e.station : null, description: e.description || null, veg: e.veg, available: e.available ?? true }); };
  const del = async (m) => { if (!await confirmBox('Delete ' + m.name + '? This cannot be undone.', { title: 'Delete dish', danger: true, ok: 'Delete' })) return; try { await A('/api/menu/' + m.id, { method: 'DELETE' }); toast('Dish deleted'); reload(true); } catch (e) { toast.err(e.message); } };
  const set = (k) => (e) => setEd({ ...ed, [k]: e.target.value });
  const shown = menu.filter(m => !q || (m.name + ' ' + (m.category || '')).toLowerCase().includes(q.toLowerCase()));
  return <><PageHead title="Menu" sub="Add, edit and hide dishes"><div className="searchbox"><Search className="ico" /><input className="input sm" style={{ width: 200 }} placeholder="Find a dish" value={q} onChange={e => setQ(e.target.value)} /></div>
    <button className="btn primary" onClick={() => { setNewCat(false); setEd({ ...blank }); }}><Plus className="ico sm" />Add dish</button></PageHead>
    {lim > 0 && <div className="card pad row" style={{ marginBottom: 14, gap: 16 }}><div className="grow"><div className="row between" style={{ fontSize: 13, marginBottom: 6 }}><span className="muted">Dishes on your plan</span><b>{menu.length} / {lim}</b></div><Progress pct={menu.length / lim * 100} /></div>{menu.length >= lim * .9 && <button className="btn sm" onClick={() => go('plan')}>Upgrade</button>}</div>}
    {!menu.length ? <div className="card"><Empty title="Your menu is empty" hint="Add your first dish to get started."><button className="btn primary" onClick={() => setEd({ ...blank })}>Add dish</button></Empty></div> :
      [...new Set(shown.map(m => m.category || 'Other'))].map(cat => <div key={cat} style={{ marginBottom: 20 }}><h3 style={{ margin: '0 2px 10px', fontSize: 16 }}>{cat} <span className="muted" style={{ fontWeight: 500, fontSize: 13 }}>· {shown.filter(m => (m.category || 'Other') === cat).length}</span></h3>
        <div className="col" style={{ gap: 8 }}>{shown.filter(m => (m.category || 'Other') === cat).map((m, i) => <div key={m.id} className="card dishrow rise" style={{ '--i': Math.min(i, 8), opacity: m.available ? 1 : .6 }}>
          <div className="pic">{m.imageUrl ? <img src={m.imageUrl} alt="" /> : emoji(m.name)}</div>
          <div className="grow"><div className="row wrap" style={{ gap: 8 }}><Veg v={m.veg} /><b>{m.name}</b>{m.offerPercent > 0 && <Badge tone="ok">{m.offerPercent}% off</Badge>}{!m.available && <Badge tone="err">Unavailable</Badge>}{m.station && <Badge tone="info">{m.station}</Badge>}</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{m.prepMinutes ? <><Timer className="ico sm" style={{ verticalAlign: -3 }} /> {m.prepMinutes} min · </> : ''}{m.description || 'No description'}</div></div>
          <b className="mono">{inr(m.price)}</b>
          <div className="row" style={{ gap: 4 }}><button className="btn ghost icon sm" title={m.available ? 'Mark unavailable' : 'Mark available'} onClick={() => save({ ...m, available: !m.available })}>{m.available ? <Eye className="ico sm" /> : <EyeOff className="ico sm" />}</button>
            <button className="btn ghost icon sm" title="Edit" onClick={() => { setNewCat(false); setEd({ ...blank, ...m, price: m.price, offerPercent: m.offerPercent || '', prepMinutes: m.prepMinutes || '', station: m.station || '', description: m.description || '' }); }}><Pencil className="ico sm" /></button>
            <button className="btn ghost icon sm" title="Delete" onClick={() => del(m)}><Trash2 className="ico sm" style={{ color: 'var(--err)' }} /></button></div></div>)}</div></div>)}
    <Modal open={!!ed} onClose={() => setEd(null)} wide title={ed?.id ? 'Edit dish' : 'Add a dish'} footer={<><button className="btn ghost" onClick={() => setEd(null)}>Cancel</button><button className="btn primary" disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save dish'}</button></>}>
      {ed && <div className="grid g2" style={{ gap: 14 }}>
        <Field label="Dish name"><input className="input" value={ed.name} onChange={set('name')} maxLength={80} autoFocus /></Field>
        <Field label="Category">{newCat ? <div className="row"><input className="input" placeholder="New category name" value={ed.category} onChange={set('category')} /><button className="btn ghost sm" onClick={() => { setNewCat(false); setEd({ ...ed, category: '' }); }}>List</button></div> : <select className="select" value={ed.category} onChange={e => e.target.value === '__new' ? (setNewCat(true), setEd({ ...ed, category: '' })) : setEd({ ...ed, category: e.target.value })}><option value="">Select category</option>{cats.map(x => <option key={x}>{x}</option>)}<option value="__new">New category…</option></select>}</Field>
        <Field label="Price (₹)"><input className="input" type="number" min="0" value={ed.price} onChange={set('price')} /></Field>
        <Field label="Offer (% off)" hint="Leave empty for no offer"><input className="input" type="number" min="0" max="90" value={ed.offerPercent} onChange={set('offerPercent')} /></Field>
        <Field label="Type"><div className="tabs">{[[null, 'Not set'], [true, 'Veg'], [false, 'Non-veg']].map(([v, l]) => <button key={l} className={'tab' + (ed.veg === v ? ' on' : '')} onClick={() => setEd({ ...ed, veg: v })}>{l}</button>)}</div></Field>
        <Field label="Preparation time (minutes)" hint="Shown to guests next to the dish"><input className="input" type="number" min="1" max="180" value={ed.prepMinutes} onChange={set('prepMinutes')} /></Field>
        <Field label="Kitchen station" hint={multi ? 'Used to split tickets between stations' : 'Multiple kitchen stations need the Professional plan'}>{multi ? <><input className="input" list="stations" placeholder="e.g. Tandoor, Grill, Bar" value={ed.station} onChange={set('station')} maxLength={30} /><datalist id="stations">{stations.map(s => <option key={s} value={s} />)}</datalist></> : <button className="btn" onClick={() => go('plan')}><Lock className="ico sm" />Upgrade to use stations</button>}</Field>
        <Field label="Image link (optional)"><input className="input" value={ed.imageUrl || ''} onChange={set('imageUrl')} placeholder="https://…" /></Field>
        <Field label="Description" style={{ gridColumn: '1 / -1' }}><textarea className="textarea" maxLength={200} value={ed.description} onChange={set('description')} placeholder="A short line guests will read (max 200 characters)" /></Field></div>}</Modal></>;
}
