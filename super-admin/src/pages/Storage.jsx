import { useEffect, useState } from 'react';
import { HardDrive, Database, AlertTriangle } from 'lucide-react';
import { PageHead, Kpi, DataTable, Progress, Badge, Skeleton, bytes, num } from '../ui';

export default function Storage({ c }) {
  const { A } = c; const [d, setD] = useState(null); useEffect(() => { A('/api/platform/analytics').then(setD); }, []);
  if (!d) return <Skeleton h={300} />; const R = [...d.restaurants].sort((a, b) => b.estBytes - a.estBytes), warn = R.filter(r => r.storagePct >= 80);
  return <><PageHead title="Storage" sub="Database space used by each restaurant" />
    <div className="grid g3" style={{ marginBottom: 14 }}><Kpi i={0} icon={Database} label="Database size (measured)" value={d.dbSizeBytes || 0} format={v => d.dbSizeBytes == null ? '—' : bytes(v)} sub="Everything, including indexes" /><Kpi i={1} icon={HardDrive} label="Restaurant data (estimated)" value={d.estimatedBytes} format={v => bytes(v)} sub={num(R.reduce((s, r) => s + r.rows, 0)) + ' rows'} /><Kpi i={2} icon={AlertTriangle} label="Near their plan limit" value={warn.length} sub={warn.map(r => r.name).slice(0, 2).join(', ') || 'Everyone has room'} /></div>
    <DataTable rows={R} cols={[{ h: 'Restaurant', r: r => <b>{r.name}</b> }, { h: 'Plan', r: r => <span className={'pchip ' + r.plan}>{r.plan[0] + r.plan.slice(1).toLowerCase()}</span> }, { h: 'Rows', num: true, r: r => num(r.rows) }, { h: 'Used (est.)', num: true, r: r => bytes(r.estBytes) }, { h: 'Plan allows', num: true, r: r => bytes(r.storageLimitBytes) },
      { h: 'Usage', r: r => <div style={{ minWidth: 160 }}><div className="row between" style={{ fontSize: 12.5 }}><span className="mono">{r.storagePct}%</span>{r.storagePct >= 100 ? <Badge tone="err">Over limit</Badge> : r.storagePct >= 80 ? <Badge tone="warn">Near limit</Badge> : null}</div><Progress pct={r.storagePct} /></div> }]} />
    <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>{d.note}</p></>;
}
