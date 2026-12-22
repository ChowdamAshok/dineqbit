import { useState } from 'react';
import { Timer, CheckCircle2, AlertTriangle, XCircle, Lock } from 'lucide-react';
import { PageHead, Tabs, Kpi, AreaChart, VBars, HBars, DataTable, Locked, Badge, Empty, fmtTime } from './ui';

const DAY = 864e5, sod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; }, ts = (o) => new Date(o.createdAt).getTime(), mins = (a, b) => (new Date(b) - new Date(a)) / 60000;
const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pc = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const fm = (v) => v == null ? '—' : v < 1 ? '<1 min' : Math.round(v) + ' min';

export default function Perf({ orders, thrOf, has, onUpgrade }) {
  const [days, setDays] = useState('7'); if (!has('kitchen_reports')) return <><PageHead title="Kitchen performance" /><Locked title="Kitchen performance reports are on the Professional plan" text="See how fast the kitchen cooks, how many orders run late, which dishes are slow and when you are busiest." action={<button className="btn primary" onClick={onUpgrade}><Lock className="ico sm" />Ask your admin to upgrade</button>} /></>;
  const n = +days, from = sod(Date.now()) - (n - 1) * DAY, list = orders.filter(o => ts(o) >= from), done = list.filter(o => o.readyAt && o.status !== 'CANCELLED'), canc = list.filter(o => o.status === 'CANCELLED');
  const wait = done.map(o => mins(o.createdAt, o.readyAt)).filter(v => v >= 0 && v < 240), cook = done.filter(o => o.preparingAt && new Date(o.readyAt) > new Date(o.preparingAt)).map(o => mins(o.preparingAt, o.readyAt));
  const avg = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null, onTime = done.length ? done.filter(o => mins(o.createdAt, o.readyAt) <= thrOf(o)).length / done.length * 100 : null, late = done.filter(o => mins(o.createdAt, o.readyAt) > thrOf(o)).length;
  const hours = Array.from({ length: 24 }, (_, h) => ({ label: h % 3 === 0 ? (h % 12 || 12) + (h < 12 ? 'a' : 'p') : '', value: list.filter(o => new Date(o.createdAt).getHours() === h).length }));
  const series = Array.from({ length: n }, (_, i) => { const s = sod(Date.now()) - (n - 1 - i) * DAY, d = done.filter(o => ts(o) >= s && ts(o) < s + DAY); return { label: new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), value: d.length ? Math.round(avg(d.map(o => mins(o.createdAt, o.readyAt))) * 10) / 10 : 0 }; });
  const dish = {}; done.forEach(o => { const w = mins(o.createdAt, o.readyAt); new Set(o.items.map(l => l.name.replace(' (free reward)', ''))).forEach(nm => { const d = dish[nm] || (dish[nm] = { n: nm, c: 0, w: 0 }); d.c++; d.w += w; }); });
  const slowDish = Object.values(dish).filter(d => d.c >= 2).map(d => ({ label: d.n, value: d.w / d.c, text: Math.round(d.w / d.c) + ' min · ' + d.c + ' orders' })).sort((a, b) => b.value - a.value).slice(0, 6);
  const who = { CUSTOMER: 0, KITCHEN: 0, ADMIN: 0 }; canc.forEach(o => { who[o.cancelledBy] = (who[o.cancelledBy] || 0) + 1; });
  const slowest = [...done].sort((a, b) => mins(b.createdAt, b.readyAt) - mins(a.createdAt, a.readyAt)).slice(0, 6);
  return <><PageHead title="Kitchen performance" sub="How the kitchen is doing"><Tabs tabs={[['1', 'Today'], ['7', '7 days'], ['30', '30 days']]} value={days} onChange={setDays} /></PageHead>
    <div className="grid g4" style={{ marginBottom: 14 }}><Kpi i={0} icon={CheckCircle2} label="Orders completed" value={done.length} sub={list.length + ' received'} /><Kpi i={1} icon={Timer} label="Average wait" value={avg(wait) ?? 0} format={v => avg(wait) == null ? '—' : fm(v)} sub={'Median ' + fm(med(wait)) + ' · slowest 10% over ' + fm(pc(wait, .9))} />
      <Kpi i={2} icon={AlertTriangle} label="On time" value={onTime ?? 0} format={v => onTime == null ? '—' : Math.round(v) + '%'} sub={late + ' ran late'} /><Kpi i={3} icon={XCircle} label="Cancelled" value={canc.length} sub={`Guests ${who.CUSTOMER || 0} · Kitchen ${who.KITCHEN || 0} · Admin ${who.ADMIN || 0}`} /></div>
    <div className="pgrid" style={{ marginBottom: 14 }}><div className="card pad"><div className="card-h"><h3>Average wait per day (minutes)</h3></div><AreaChart data={series} format={(v) => Math.round(v)} /></div><div className="card pad"><div className="card-h"><h3>Orders by hour</h3></div><VBars data={hours} height={160} /></div></div>
    <div className="pgrid"><div className="card pad"><div className="card-h"><h3>Slowest dishes</h3><span className="muted" style={{ fontSize: 13 }}>avg wait of orders containing them</span></div>{slowDish.length ? <HBars rows={slowDish} /> : <p className="muted">Not enough orders yet.</p>}</div>
      <div className="card pad"><div className="card-h"><h3>Longest waits</h3></div>{slowest.length ? <div className="col" style={{ gap: 6 }}>{slowest.map(o => <div key={o.id} className="row between"><span><b>Table {o.tableNo}</b> <span className="muted">· {fmtTime(o.createdAt)} · {o.items.length} item{o.items.length > 1 ? 's' : ''}</span></span><Badge tone={mins(o.createdAt, o.readyAt) > thrOf(o) ? 'err' : 'ok'}>{fm(mins(o.createdAt, o.readyAt))}</Badge></div>)}</div> : <p className="muted">No completed orders yet.</p>}</div></div></>;
}
