import { useEffect, useState } from 'react';
import { KeyRound, Trash2, Copy, RefreshCw } from 'lucide-react';
import { PageHead, Badge, DataTable, confirmBox, toast } from '../ui';

export default function Staff({ c }) {
  const { A, rest, user, reload } = c; const [list, setList] = useState(null), [code, setCode] = useState(rest.kitchenCode || '');
  const load = () => A('/api/staff').then(setList).catch(e => toast.err(e.message)); useEffect(() => { load(); }, []); useEffect(() => setCode(rest.kitchenCode || ''), [rest.kitchenCode]);
  const regen = async () => { if (!await confirmBox('Create a new join code? The old code stops working for new sign-ups.', { title: 'New kitchen code', ok: 'Create' })) return; try { const r = await A('/api/restaurant/kitchen-code', { method: 'POST' }); setCode(r.kitchenCode); toast('New kitchen code created'); reload(true); } catch (e) { toast.err(e.message); } };
  const del = async (u) => { if (!await confirmBox('Remove ' + u.name + '? They will no longer be able to sign in.', { danger: true, ok: 'Remove', title: 'Remove staff' })) return; try { await A('/api/staff/' + u.id, { method: 'DELETE' }); toast('Account removed'); load(); } catch (e) { toast.err(e.message); } };
  return <><PageHead title="Staff" sub={'People who can sign in to ' + (rest.name || 'your restaurant') + "'s panels"} />
    <div className="card pad row wrap" style={{ marginBottom: 16, gap: 18 }}><div className="k-ic" style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--brand-soft)', color: 'var(--brand)', display: 'grid', placeItems: 'center' }}><KeyRound className="ico" /></div>
      <div className="grow"><div className="muted" style={{ fontSize: 13 }}>Kitchen join code</div><b style={{ fontFamily: 'var(--display)', fontSize: 26, letterSpacing: '.18em' }}>{code || '—'}</b><div className="muted" style={{ fontSize: 13 }}>Kitchen staff open the Kitchen panel, choose Register and enter this code.</div></div>
      <button className="btn" onClick={() => { navigator.clipboard?.writeText(code); toast('Code copied'); }}><Copy className="ico sm" />Copy</button><button className="btn" onClick={regen}><RefreshCw className="ico sm" />New code</button></div>
    <DataTable rows={list || []} cols={[{ h: 'Name', r: u => <b>{u.name}</b> }, { h: 'Email', r: u => u.email }, { h: 'Role', r: u => <Badge tone={u.role === 'ADMIN' ? 'brand' : 'info'}>{u.role === 'ADMIN' ? 'Admin' : 'Kitchen'}</Badge> }, { h: '', r: u => u.email !== user?.email && <button className="btn ghost icon sm" onClick={() => del(u)}><Trash2 className="ico sm" style={{ color: 'var(--err)' }} /></button> }]} /></>;
}
