import { useEffect, useState } from 'react';
import { ShoppingBag, IndianRupee, Store, Activity } from 'lucide-react';
import { PageHead, Kpi, AreaChart, DataTable, Badge, Progress, Skeleton, inr, num, timeAgo, kf } from '../ui';

export default function Analytics({ c }) {
  const { A } = c; const [d, setD] = useState(null); useEffect(() => { A('/api/platform/analytics').then(setD); }, []);
  if (!d) return <Skeleton h={300} />; const R = d.restaurants, series = d.daily.map(x => ({ label: x.d.slice(5), value: Number(x.c) })), rev = d.daily.map(x => ({ label: x.d.slice(5), value: Number(x.r) }));
  const live = R.filter(r => r.orders7 > 0).length, o30 = R.reduce((s, r) => s + r.orders30, 0), r30 = R.reduce((s, r) => s + r.revenue30, 0);
  return <><PageHead title="Usage analytics" sub="How restaurants are using the platform (last 30 days)" />
    <div className="grid g4" style={{ marginBottom: 14 }}><Kpi i={0} icon={Store} label="Active this week" value={live} sub={'of ' + R.length + ' restaurants'} /><Kpi i={1} icon={ShoppingBag} label="Orders (30 days)" value={o30} /><Kpi i={2} icon={IndianRupee} label="Order value (30 days)" value={r30} format={v => inr(Math.round(v))} /><Kpi i={3} icon={Activity} label="Avg orders per restaurant" value={R.length ? o30 / R.length : 0} format={v => Math.round(v)} /></div>
    <div className="grid g2" style={{ marginBottom: 14 }}><div className="card pad"><div className="card-h"><h3>Orders per day</h3><span className="muted" style={{ fontSize: 13 }}>all restaurants · 14 days</span></div><AreaChart data={series} /></div><div className="card pad"><div className="card-h"><h3>Order value per day</h3></div><AreaChart data={rev} format={kf} /></div></div>
    <DataTable rows={[...R].sort((a, b) => b.orders30 - a.orders30)} cols={[{ h: 'Restaurant', r: r => <><b>{r.name}</b>{!r.active && <Badge tone="err">Disabled</Badge>}<div className="muted" style={{ fontSize: 12.5 }}>{r.code}</div></> }, { h: 'Plan', r: r => <span className={'pchip ' + r.plan}>{r.plan[0] + r.plan.slice(1).toLowerCase()}</span> },
      { h: 'Orders 30d', num: true, r: r => num(r.orders30) }, { h: 'Order value', num: true, r: r => inr(r.revenue30) }, { h: 'Last order', r: r => r.lastOrderAt ? timeAgo(r.lastOrderAt) : <span className="muted">none</span> },
      { h: 'Orders this month', r: r => <div style={{ minWidth: 130 }}><div className="mono" style={{ fontSize: 13 }}>{num(r.ordersMonth)} / {r.ordersLimit > 0 ? num(r.ordersLimit) : '∞'}</div>{r.ordersLimit > 0 && <Progress pct={r.ordersMonth / r.ordersLimit * 100} />}</div> },
      { h: 'Dishes', num: true, r: r => r.menuItems + (r.menuLimit > 0 ? ' / ' + r.menuLimit : '') }, { h: 'Guests', num: true, r: r => num(r.customers) }, { h: 'Staff', num: true, r: r => r.staff }]} /></>;
}
