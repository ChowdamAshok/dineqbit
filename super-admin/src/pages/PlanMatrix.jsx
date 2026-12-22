import { useState } from 'react';
import { Check, X, Pencil, Save, RotateCcw } from 'lucide-react';
import { inr, num, toast, confirmBox } from '../ui';

const CORE = ['qr_ordering', 'kitchen_panel', 'support'];
const NUMS = [['Tables', 'maxTables', 'Up to 50'], ['Dishes', 'maxMenu', '-1 = unlimited'], ['Orders / month', 'maxOrdersMonth', '-1 = unlimited'], ['Storage (MB)', 'storageMb', '1 GB = 1024']];
const show = { maxTables: v => v, maxMenu: v => v > 0 ? v : 'Unlimited', maxOrdersMonth: v => v > 0 ? num(v) : 'Unlimited', storageMb: v => v >= 1024 ? v / 1024 + ' GB' : v + ' MB' };

/** The plan comparison table. Press "Edit plans" to change names, prices, limits and ticks, then Save. */
export default function PlanMatrix({ A, pl, setPl }) {
  const [draft, setDraft] = useState(null), [busy, setBusy] = useState(false); if (!pl) return null;
  const edit = !!draft, plans = draft || pl.plans, L = pl.featureLabels;
  const upd = (i, k, v) => setDraft(d => d.map((p, j) => j === i ? { ...p, [k]: v } : p));
  const tick = (i, f) => { if (CORE.includes(f)) return; setDraft(d => d.map((p, j) => j !== i ? p : { ...p, features: p.features.includes(f) ? p.features.filter(x => x !== f) : [...p.features, f] })); };
  const n = (i, k) => (e) => upd(i, k, e.target.value === '' ? '' : +e.target.value);
  const save = async () => {
    if (draft.some(p => [p.monthly, p.yearly, p.maxTables, p.maxMenu, p.maxOrdersMonth, p.storageMb].some(v => v === '' || Number.isNaN(v)))) { toast.err('Please fill in every number.'); return; }
    setBusy(true); try { setPl(await A('/api/platform/plans', { method: 'PUT', body: JSON.stringify({ plans: draft }) })); setDraft(null); toast('Plans saved. Restaurants see the change within a minute.'); } catch (e) { toast.err(e.message); } setBusy(false);
  };
  const reset = async () => { if (!await confirmBox('Restore the built-in names, prices, limits and ticks for all four plans?', { title: 'Restore defaults', ok: 'Restore' })) return; try { setPl(await A('/api/platform/plans/reset', { method: 'POST' })); setDraft(null); toast('Defaults restored'); } catch (e) { toast.err(e.message); } };
  const word = (p, k) => k === 'reports_basic' ? (p.features.includes('reports_advanced') ? 'Advanced' : 'Basic') : k === 'analytics_basic' ? (p.features.includes('analytics_advanced') ? 'Advanced' : p.features.includes(k) ? 'Basic' : null) : null;
  const keys = Object.keys(L).filter(k => edit || !['reports_advanced', 'analytics_advanced'].includes(k));
  return <>
    <div className="row between wrap" style={{ margin: '0 2px 10px' }}><h3>What each plan includes</h3>
      <div className="row" style={{ gap: 8 }}>{edit ? <><button className="btn ghost" onClick={() => setDraft(null)}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}><Save className="ico sm" />{busy ? 'Saving…' : 'Save plans'}</button></> : <><button className="btn ghost" onClick={reset}><RotateCcw className="ico sm" />Restore defaults</button><button className="btn" onClick={() => setDraft(JSON.parse(JSON.stringify(pl.plans)))}><Pencil className="ico sm" />Edit plans</button></>}</div></div>
    {edit && <div className="banner-note">Editing: change any name, price or number, and tap a tick or cross to add or remove a feature. Core features (QR ordering, kitchen panel, support) are always included. Prices are in rupees.</div>}
    <div className="tbl-wrap"><table className="matrix"><thead><tr><th>Feature</th>{plans.map((p, i) => <th key={p.id}>{edit ? <input className="input sm" style={{ width: 130, textAlign: 'center' }} value={p.name} maxLength={20} onChange={e => upd(i, 'name', e.target.value)} /> : p.name}
      {edit ? <div className="col" style={{ gap: 6, marginTop: 8, alignItems: 'center' }}><label className="pm">₹/month <input className="input sm" type="number" min="0" disabled={p.id === 'FREE'} value={p.monthly} onChange={n(i, 'monthly')} /></label><label className="pm">₹/year <input className="input sm" type="number" min="0" disabled={p.id === 'FREE'} value={p.yearly} onChange={n(i, 'yearly')} /></label></div>
        : <div style={{ fontFamily: 'var(--font)', fontSize: 13, fontWeight: 600, color: 'var(--ink-3)' }}>{p.monthly ? inr(p.monthly) + '/mo · ' + inr(p.yearly) + '/yr' : 'Free'}</div>}</th>)}</tr></thead>
      <tbody>{keys.map(k => <tr key={k}><td>{edit ? L[k] : k === 'reports_basic' ? 'Sales reports' : k === 'analytics_basic' ? 'Customer analytics' : L[k]}</td>{plans.map((p, i) => <td key={p.id}>{edit ? <button type="button" className={'tickbtn ' + (p.features.includes(k) ? 'on' : 'off')} disabled={CORE.includes(k)} onClick={() => tick(i, k)} aria-label={L[k] + ' in ' + p.name} aria-pressed={p.features.includes(k)}>{p.features.includes(k) ? <Check className="ico sm" /> : <X className="ico sm" />}</button> : word(p, k) ? <b style={{ fontSize: 13 }}>{word(p, k)}</b> : p.features.includes(k) ? <Check className="ico sm y" /> : <X className="ico sm n" />}</td>)}</tr>)}
        {NUMS.map(([lab, k, hint]) => <tr key={k}><td>{lab}{edit && <div className="muted" style={{ fontSize: 11.5 }}>{hint}</div>}</td>{plans.map((p, i) => <td key={p.id} className="mono">{edit ? <input className="input sm" type="number" style={{ width: 100, textAlign: 'center' }} value={p[k]} onChange={n(i, k)} /> : show[k](p[k])}</td>)}</tr>)}</tbody></table></div>
    <p className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>Saved changes are stored in the database and apply to every restaurant straight away. An expired paid plan automatically falls back to Free features. Multiple branches is listed for Enterprise but is set up manually for now.</p></>;
}
