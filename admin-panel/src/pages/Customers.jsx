import { useEffect, useState } from 'react';
import { Users, Repeat, UserPlus, IndianRupee, Lock } from 'lucide-react';
import { PageHead, Kpi, DataTable, VBars, Donut, Locked, Skeleton, inr, timeAgo, fmtDate } from '../ui';

export default function Customers({ c }) {
  const { A, go } = c; const [d, setD] = useState(null), [err, setErr] = useState('');
  useEffect(() => { A('/api/analytics/customers').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <p className="err-text">{err}</p>; if (!d) return <div className="grid g4"><Skeleton h={96} /><Skeleton h={96} /><Skeleton h={96} /><Skeleton h={96} /></div>;
  const hrs = (d.peakHours || []).map((v, h) => ({ label: h % 3 === 0 ? (h % 12 || 12) + (h < 12 ? 'a' : 'p') : '', value: v })), wk = (d.weekdays || []).map((v, i) => ({ label: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i], value: v }));
  const f = d.frequency || [0, 0, 0, 0], cols = ['var(--ink-3)', 'var(--info)', 'var(--brand)', 'var(--accent)'];
  const table = (rows) => <DataTable rows={rows} cols={[{ h: 'Customer', r: r => <><b>{r.name}</b><div className="muted" style={{ fontSize: 12.5 }}>{r.email}</div></> }, { h: 'Orders', num: true, r: r => r.orders }, { h: 'Spent', num: true, r: r => inr(r.spent) }, { h: 'Last visit', r: r => r.lastOrderAt ? timeAgo(r.lastOrderAt) : '—' }, { h: 'Stamps', num: true, r: r => r.stamps }]} />;
  return <><PageHead title="Customers" sub={`Based on the last ${d.windowDays} days of orders from logged-in guests`} />
    <div className="grid g4" style={{ marginBottom: 14 }}><Kpi i={0} icon={Users} label="Registered guests" value={d.customers} sub={d.newThisMonth + ' new this month'} /><Kpi i={1} icon={Repeat} label="Repeat guests" value={d.repeat} sub={d.repeatRate + '% of guests who ordered'} /><Kpi i={2} icon={IndianRupee} label="Average spend per guest" value={d.avgSpend} format={v => inr(Math.round(v))} /><Kpi i={3} icon={UserPlus} label="Orders without login" value={d.guestOrderShare} format={v => v.toFixed(0) + '%'} sub="Invite guests to log in" /></div>
    <h3 style={{ margin: '0 2px 10px' }}>Top guests</h3>{table(d.top)}
    <h3 style={{ margin: '26px 2px 12px' }}>Advanced analytics</h3>
    {!d.advanced ? <Locked title="Advanced customer analytics is on the Professional plan" text="See your busiest hours and days, how often guests come back, and which regulars have gone quiet." action={<button className="btn primary" onClick={() => go('plan')}><Lock className="ico sm" />Compare plans</button>} /> :
      <><div className="grid g2" style={{ marginBottom: 14 }}><div className="card pad"><div className="card-h"><h3>Busiest hours</h3></div><VBars data={hrs} height={130} /></div><div className="card pad"><div className="card-h"><h3>Busiest days</h3></div><VBars data={wk} height={130} /></div>
        <div className="card pad"><div className="card-h"><h3>How often guests return</h3></div><Donut parts={[['1 order', f[0]], ['2–3 orders', f[1]], ['4–6 orders', f[2]], ['7+ orders', f[3]]].map(([label, value], i) => ({ label, value, color: cols[i] }))} /></div>
        <div className="card pad col"><div className="card-h"><h3>Loyalty</h3></div><div className="kpi" style={{ padding: 0 }}><div className="k-l">Free starters waiting to be claimed</div><div className="k-v">{d.freeStartersOutstanding}</div></div></div></div>
        <h3 style={{ margin: '0 2px 10px' }}>Regulars who have gone quiet <span className="muted" style={{ fontWeight: 500, fontSize: 13 }}>· no order for 3+ weeks</span></h3>{d.atRisk.length ? table(d.atRisk) : <div className="card pad muted">Nobody at risk right now.</div>}</>}</>;
}
