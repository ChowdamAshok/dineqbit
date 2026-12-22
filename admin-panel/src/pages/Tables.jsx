import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, CalendarDays, Link2 } from 'lucide-react';
import { PageHead, Field, Badge, Progress } from '../ui';

function QR({ url, size = 180 }) { const [s, setS] = useState(''); useEffect(() => { QRCode.toDataURL(url, { width: size, margin: 1 }).then(setS); }, [url]); return s ? <img src={s} width={size * .78} height={size * .78} alt="QR code" style={{ borderRadius: 8 }} /> : <div className="sk" style={{ width: size * .78, height: size * .78 }} />; }
export default function Tables({ c }) {
  const { rest, base, setBase, A, reload, feat, has, tt } = c, [tables, setT] = useState(rest.tables || 6);
  const cap = feat?.limits?.tables ?? 50;
  const save = async (v) => { const n = Math.max(1, Math.min(50, +v || 1)); setT(n); if (n > cap) { tt.err('Your plan allows up to ' + cap + ' tables'); return; } try { await A('/api/tables', { method: 'PUT', body: JSON.stringify({ count: n }) }); reload(true); } catch (e) { tt.err(e.message); } };
  return <><PageHead title="Tables & QR codes" sub="Print one QR code per table. Guests scan it to open your menu."><button className="btn primary noprint" onClick={() => window.print()}><Printer className="ico sm" />Print QR codes</button></PageHead>
    <div className="card pad noprint grid g3" style={{ marginBottom: 14, alignItems: 'end' }}><Field label="Customer app address" hint="Where your customer app is hosted"><input className="input" value={base} onChange={e => { setBase(e.target.value); localStorage.setItem('dq_base', e.target.value); }} /></Field>
      <Field label="Number of tables" hint={`Your plan allows up to ${cap}`}><input className="input" type="number" min="1" max={cap} value={tables} onChange={e => save(e.target.value)} /></Field>
      <div><div className="row between" style={{ fontSize: 13 }}><span className="muted">Tables used</span><b>{tables} / {cap}</b></div><Progress pct={tables / cap * 100} /></div></div>
    {has('reservations') && <div className="card pad row wrap noprint" style={{ marginBottom: 14, gap: 18 }}><QR url={`${base}/?r=${rest.code}&reserve=1`} size={120} /><div className="grow"><h3 className="row" style={{ gap: 8 }}><CalendarDays className="ico" />Reservation link</h3><p className="sub" style={{ margin: '4px 0 8px' }}>Share this link or QR on your website, Instagram or Google profile so guests can request a table.</p><div className="row"><input className="input sm" readOnly value={`${base}/?r=${rest.code}&reserve=1`} onFocus={e => e.target.select()} /><button className="btn sm" onClick={() => { navigator.clipboard?.writeText(`${base}/?r=${rest.code}&reserve=1`); tt('Link copied'); }}><Link2 className="ico sm" />Copy</button></div></div></div>}
    <div className="qrg">{Array.from({ length: tables }, (_, i) => i + 1).map(t => <div key={t} className="card qrc hover"><QR url={`${base}/?r=${rest.code}&table=${t}`} /><b style={{ fontFamily: 'var(--display)', fontSize: 17 }}>Table {t}</b><span className="muted" style={{ fontSize: 12 }}>Scan to order</span></div>)}</div></>;
}
