import { Store, CreditCard, IndianRupee, ShoppingBag, LifeBuoy, AlertTriangle, DatabaseBackup, ArrowRight } from 'lucide-react';
import { PageHead, Kpi, Donut, DataTable, Badge, Empty, inr, num, timeAgo } from '../ui';

const COL = { FREE: 'var(--ink-3)', BASIC: 'var(--info)', PROFESSIONAL: 'var(--brand)', ENTERPRISE: 'var(--accent)' };
export default function Overview({ c }) {
  const { ov, list, go } = c; if (!ov) return null;
  return <><PageHead title="Platform overview" sub="How DineQbit is doing right now" />
    <div className="grid g4" style={{ marginBottom: 14 }}><Kpi i={0} icon={Store} label="Restaurants" value={ov.restaurants} sub={ov.active + ' active'} /><Kpi i={1} icon={IndianRupee} label="Monthly recurring revenue" value={ov.mrr} format={v => inr(Math.round(v))} sub={ov.paying + ' paying restaurants'} /><Kpi i={2} icon={ShoppingBag} label="Orders today" value={ov.ordersToday} sub={num(ov.orders30) + ' in 30 days'} /><Kpi i={3} icon={LifeBuoy} label="Open support tickets" value={ov.openTickets} sub="Waiting for a reply" /></div>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.3fr)', marginBottom: 14 }}>
      <div className="card pad"><div className="card-h"><h3>Plans in use</h3></div><Donut parts={Object.entries(ov.byPlan).map(([k, v]) => ({ label: k[0] + k.slice(1).toLowerCase(), value: v, color: COL[k] }))} center={ov.restaurants} /></div>
      <div className="card pad"><div className="card-h"><h3>Needs attention</h3></div><div className="col" style={{ gap: 10 }}>
        {ov.expiring.length === 0 && ov.openTickets === 0 && !ov.lastBackupAt && <p className="muted">All clear.</p>}
        {ov.expiring.map(x => <div key={x.id} className="row between"><span className="row" style={{ gap: 10 }}><AlertTriangle className="ico" style={{ color: x.status === 'EXPIRED' ? 'var(--err)' : 'var(--warn)' }} /><b>{x.name}</b><span className="muted">{x.plan.toLowerCase()} plan {x.status === 'EXPIRED' ? 'has expired' : 'expires in ' + x.daysLeft + ' day' + (x.daysLeft === 1 ? '' : 's')}</span></span><button className="btn sm" onClick={() => go('subscriptions')}>Renew<ArrowRight className="ico sm" /></button></div>)}
        {ov.openTickets > 0 && <div className="row between"><span className="row" style={{ gap: 10 }}><LifeBuoy className="ico" style={{ color: 'var(--info)' }} /><b>{ov.openTickets} ticket{ov.openTickets > 1 ? 's' : ''} waiting</b></span><button className="btn sm" onClick={() => go('tickets')}>Open inbox</button></div>}
        <div className="row between"><span className="row" style={{ gap: 10 }}><DatabaseBackup className="ico" style={{ color: ov.lastBackupAt ? 'var(--ok)' : 'var(--err)' }} /><b>{ov.lastBackupAt ? 'Last backup ' + timeAgo(ov.lastBackupAt) : 'No backup yet'}</b></span><button className="btn sm" onClick={() => go('platform')}>Backups</button></div></div></div></div>
    <h3 style={{ margin: '0 2px 10px' }}>Restaurants</h3>
    <DataTable rows={list.slice(0, 8)} empty={<Empty icon={Store} title="No restaurants yet" hint="Add your first restaurant in Restaurants."><button className="btn primary" onClick={() => go('restaurants')}>Add restaurant</button></Empty>} cols={[{ h: 'Restaurant', r: r => <><b>{r.name}</b> <span className="muted mono">{r.code}</span></> }, { h: 'Plan', r: r => <span className={'pchip ' + r.plan}>{r.plan[0] + r.plan.slice(1).toLowerCase()}</span> }, { h: 'Orders', num: true, r: r => num(r.orders) }, { h: 'Status', r: r => <Badge tone={r.active ? 'ok' : 'err'}>{r.active ? 'Active' : 'Disabled'}</Badge> }]} /></>;
}
