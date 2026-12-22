import { useState } from 'react';
import { IndianRupee, ShoppingBag, LayoutGrid, TrendingUp, ArrowUpRight, ArrowDownRight, ArrowRight } from 'lucide-react';
import { Kpi, AreaChart, Donut, HBars, Tabs, DataTable, Badge, PageHead, Progress, inr, num, fmtTime } from '../ui';
import { DAY, sod, sum, ts, live, qty, oid, pct, kf, buckets, ACTIVE, TONE } from '../lib';

const Delta = ({ v }) => v == null ? null : <span style={{ color: v >= 0 ? 'var(--ok)' : 'var(--err)', display: 'inline-flex', alignItems: 'center', gap: 2, fontWeight: 600 }}>{v >= 0 ? <ArrowUpRight className="ico sm" /> : <ArrowDownRight className="ico sm" />}{Math.abs(v)}% vs previous</span>;

export default function Overview({ c }) {
  const { orders, menu, rest, feat, has, range, setRange, q, go } = c; const [period, setPeriod] = useState('Today');
  const n = period === 'Today' ? 1 : period === '7 days' ? 7 : 30, from = sod(Date.now()) - (n - 1) * DAY, to = from + n * DAY, L = orders.filter(live);
  const cur = L.filter(o => ts(o) >= from && ts(o) < to), prv = L.filter(o => ts(o) >= from - n * DAY && ts(o) < from);
  const rev = sum(cur, o => o.total), cnt = cur.length, avg = cnt ? rev / cnt : 0, prev = sum(prv, o => o.total), pc = prv.length;
  const occ = new Set(orders.filter(o => ACTIVE.includes(o.status)).map(o => o.tableNo)), tables = rest.tables || 0;
  const parts = [['New', ['NEW', 'ACCEPTED'], 'var(--info)'], ['Preparing', ['PREPARING'], 'var(--warn)'], ['Ready', ['READY'], 'var(--ok)'], ['Served', ['SERVED'], 'var(--brand)']].map(([label, s, color]) => ({ label, color, value: cur.filter(o => s.includes(o.status)).length }));
  const pop = {}; cur.forEach(o => o.items.forEach(l => { const nm = l.name.replace(' (free reward)', ''), p = pop[nm] || (pop[nm] = { n: nm, q: 0, r: 0 }); p.q += l.qty; p.r += l.price * l.qty; }));
  const top = Object.values(pop).sort((a, b) => b.r - a.r).slice(0, 5), chart = buckets(range).map(b => ({ label: b.l, value: sum(L.filter(o => ts(o) >= b.s && ts(o) < b.e), o => o.total) }));
  const ql = q.toLowerCase(), match = o => !ql || oid(o).toLowerCase().includes(ql) || ('table ' + o.tableNo).includes(ql) || o.items.some(l => l.name.toLowerCase().includes(ql));
  const ranges = has('reports_advanced') ? ['1W', '1M', '3M', '1Y'] : ['1W', '1M'];
  const usage = feat?.usage, lim = feat?.limits;
  return <>
    <PageHead title="Overview" sub="Your restaurant at a glance"><Tabs tabs={['Today', '7 days', '30 days']} value={period} onChange={setPeriod} /></PageHead>
    <div className="grid g4" style={{ marginBottom: 14 }}>
      <Kpi i={0} icon={IndianRupee} label={period === 'Today' ? "Today's revenue" : 'Revenue'} value={rev} format={v => inr(v)} sub={<Delta v={pct(rev, prev)} />} />
      <Kpi i={1} icon={ShoppingBag} label="Orders" value={cnt} sub={<Delta v={pct(cnt, pc)} />} />
      <Kpi i={2} icon={LayoutGrid} label="Tables in use" value={occ.size} format={v => Math.round(v) + ' / ' + tables} sub={Math.max(0, tables - occ.size) + ' available'} />
      <Kpi i={3} icon={TrendingUp} label="Average order" value={avg} format={v => inr(Math.round(v))} sub={<Delta v={pct(avg, pc ? prev / pc : 0)} />} /></div>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.7fr) minmax(0,1fr)', marginBottom: 14 }}>
      <div className="card pad"><div className="card-h"><h3>Revenue</h3><Tabs tabs={ranges} value={ranges.includes(range) ? range : '1W'} onChange={setRange} /></div><AreaChart data={chart} format={kf} /></div>
      <div className="card pad"><div className="card-h"><h3>Order status</h3><span className="muted" style={{ fontSize: 13 }}>{period}</span></div>{cnt ? <Donut parts={parts} center={cnt} /> : <p className="muted">No orders in this period.</p>}</div></div>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.7fr) minmax(0,1fr)' }}>
      <div className="col"><div className="card-h" style={{ margin: '4px 2px' }}><h3>Recent orders</h3><button className="btn ghost sm" onClick={() => go('orders')}>View all<ArrowRight className="ico sm" /></button></div>
        <DataTable rows={orders.filter(match).slice(0, 6)} cols={[{ h: 'Order', r: o => <b>{oid(o)}</b> }, { h: 'Table', r: o => 'T' + o.tableNo }, { h: 'Items', r: o => qty(o) }, { h: 'Amount', num: true, r: o => inr(o.total) }, { h: 'Status', r: o => <Badge tone={TONE[o.status]}>{o.status[0] + o.status.slice(1).toLowerCase()}</Badge> }, { h: 'Time', r: o => fmtTime(o.createdAt) }]} empty={<div className="empty"><h4>No orders yet</h4><p>Orders from the customer app appear here instantly.</p></div>} /></div>
      <div className="col">
        <div className="card pad"><div className="card-h"><h3>Popular items</h3></div>{top.length ? <HBars rows={top.map(p => ({ label: p.n, value: p.r, text: inr(p.r) }))} /> : <p className="muted">No sales in this period.</p>}</div>
        {usage && lim && lim.ordersMonth > 0 && <div className="card pad"><div className="card-h"><h3>Orders this month</h3><span className="muted mono" style={{ fontSize: 13 }}>{num(usage.ordersMonth)} / {num(lim.ordersMonth)}</span></div><Progress pct={usage.ordersMonth / lim.ordersMonth * 100} /><p className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>Your {feat.planName} plan includes {num(lim.ordersMonth)} online orders a month.</p></div>}
        <div className="card pad"><div className="card-h"><h3>Table activity</h3></div><div className="tgrid">{Array.from({ length: Math.min(tables, 12) }, (_, i) => i + 1).map(t => <div key={t} className={'tb' + (occ.has(t) ? ' occ' : '')}><b>T{t}</b>{occ.has(t) ? 'Busy' : 'Free'}</div>)}</div></div></div></div></>;
}
