import { useState } from 'react';
import { Download, Lock, IndianRupee, Receipt, Percent } from 'lucide-react';
import { PageHead, Kpi, DataTable, AreaChart, VBars, Donut, HBars, Tabs, inr, num, downloadText, csv as toCsv, fmtDate } from '../ui';
import { DAY, sod, sum, ts, live, gstOf, subOf, qty, kf } from '../lib';
import { Locked } from '../ui';

export default function Sales({ c }) {
  const { orders, has, go, menu } = c; const [days, setDays] = useState('14'), adv = has('reports_advanced');
  const L = orders.filter(live), n = +days, from = sod(Date.now()) - (n - 1) * DAY, cur = L.filter(o => ts(o) >= from);
  const rev = sum(cur, o => o.total), gst = sum(cur, gstOf), net = sum(cur, subOf), rows = Array.from({ length: n }, (_, i) => sod(Date.now()) - i * DAY).map(s => { const d = L.filter(o => ts(o) >= s && ts(o) < s + DAY), r = sum(d, o => o.total); return { s, n: d.length, r, avg: d.length ? Math.round(r / d.length) : 0, gst: sum(d, gstOf) }; });
  const exportCsv = () => downloadText('dineqbit-sales-' + days + 'd.csv', toCsv([['Date', 'Orders', 'Revenue', 'GST', 'Average order'], ...rows.map(r => [new Date(r.s).toISOString().slice(0, 10), r.n, r.r, r.gst, r.avg])]));
  const hours = Array.from({ length: 24 }, (_, h) => ({ label: h % 3 === 0 ? (h % 12 || 12) + (h < 12 ? 'a' : 'p') : '', value: cur.filter(o => new Date(o.createdAt).getHours() === h).length }));
  const byCat = {}; cur.forEach(o => o.items.forEach(l => { const cat = menu.find(m => m.name === l.name.replace(' (free reward)', ''))?.category || 'Other'; byCat[cat] = (byCat[cat] || 0) + l.price * l.qty; }));
  const pay = {}; cur.forEach(o => { const k = o.payMethod === 'UPI' ? 'UPI' : o.payMethod === 'COINS' ? 'Rewards' : 'Cash'; pay[k] = (pay[k] || 0) + o.total; });
  const pop = {}; cur.forEach(o => o.items.forEach(l => { const nm = l.name.replace(' (free reward)', ''); pop[nm] = (pop[nm] || 0) + l.qty; }));
  const colors = ['var(--brand)', 'var(--accent)', 'var(--info)', 'var(--ok)', 'var(--err)', 'var(--ink-3)'];
  return <><PageHead title="Sales reports" sub={adv ? 'Advanced reports' : 'Basic reports'}><Tabs tabs={[['7', '7 days'], ['14', '14 days'], ['30', '30 days']]} value={days} onChange={setDays} /><button className="btn" onClick={exportCsv}><Download className="ico sm" />Export CSV</button></PageHead>
    <div className="grid g3" style={{ marginBottom: 14 }}><Kpi i={0} icon={IndianRupee} label="Revenue" value={rev} format={v => inr(v)} sub={cur.length + ' orders'} /><Kpi i={1} icon={Receipt} label="Net sales (before GST)" value={net} format={v => inr(v)} /><Kpi i={2} icon={Percent} label="GST collected" value={gst} format={v => inr(v)} sub="Split equally into CGST and SGST" /></div>
    <div className="card pad" style={{ marginBottom: 14 }}><div className="card-h"><h3>Daily revenue</h3></div><AreaChart data={[...rows].reverse().map(r => ({ label: new Date(r.s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), value: r.r }))} format={kf} /></div>
    <DataTable rows={rows} rowKey={r => r.s} cols={[{ h: 'Date', r: r => new Date(r.s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) }, { h: 'Orders', num: true, r: r => r.n }, { h: 'Revenue', num: true, r: r => inr(r.r) }, { h: 'GST', num: true, r: r => inr(r.gst) }, { h: 'Avg order', num: true, r: r => r.n ? inr(r.avg) : '—' }]} />
    <h3 style={{ margin: '26px 2px 12px' }}>Advanced insights</h3>
    {!adv ? <Locked title="Advanced reports are on the Professional plan" text="See busy hours, sales by category, payment mix and best-selling dishes, and look back up to a year." action={<button className="btn primary" onClick={() => go('plan')}><Lock className="ico sm" />Compare plans</button>} /> :
      <div className="grid g2"><div className="card pad"><div className="card-h"><h3>Busy hours</h3></div><VBars data={hours} height={140} /></div>
        <div className="card pad"><div className="card-h"><h3>Sales by category</h3></div>{Object.keys(byCat).length ? <Donut parts={Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v], i) => ({ label: k, value: v, color: colors[i % 6] }))} /> : <p className="muted">No sales yet.</p>}</div>
        <div className="card pad"><div className="card-h"><h3>Payment mix</h3></div>{Object.keys(pay).length ? <Donut parts={Object.entries(pay).map(([k, v], i) => ({ label: k, value: v, color: colors[i % 6] }))} /> : <p className="muted">No sales yet.</p>}</div>
        <div className="card pad"><div className="card-h"><h3>Best sellers</h3></div><HBars rows={Object.entries(pop).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => ({ label: k, value: v, text: v + ' sold' }))} /></div></div>}</>;
}
