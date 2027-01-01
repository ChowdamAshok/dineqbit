import { useEffect, useState } from 'react';
import { PageHead } from '../ui';

const IDEAS = [['Offer', 'Today’s offer 🎉', 'Hi {name}, enjoy a special offer with us today.'], ['Hungry?', 'Feeling hungry? 🍛', 'Hi {name}, fresh food is ready. Come visit us!'], ['Streak', 'Keep your streak 🔥', '{name}, visit again to grow your reward streak.']];

export default function NotifyPage({ c }) {
  const { A, tt } = c, [aud, setAud] = useState({ devices: 0, people: [] }), [f, setF] = useState({ title: '', body: '', to: 'all' }), [busy, setBusy] = useState(false);
  const load = () => A('/api/push/audience').then(setAud).catch((e) => tt.err(e.message));
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    setBusy(true);
    try { const r = await A('/api/push/send', { method: 'POST', body: JSON.stringify(f) }); tt(`Sent to ${r.sent} device(s)` + (r.failed ? `, ${r.failed} failed: ${r.error}` : '')); load(); }
    catch (e) { tt.err(e.message); }
    setBusy(false);
  };
  return <><PageHead title="Notifications" sub={`${aud.devices} device(s) have turned notifications on`} />
    <div className="card pad" style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{IDEAS.map(([label, title, body]) => <button key={label} className="btn sm" onClick={() => setF({ ...f, title, body })}>{label}</button>)}</div>
      <label>Send to<select className="input" value={f.to} onChange={set('to')}><option value="all">Everyone</option>{aud.people.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}</select></label>
      <label>Title<input className="input" maxLength={60} value={f.title} onChange={set('title')} /></label>
      <label>Message<textarea className="input" rows={3} maxLength={200} value={f.body} onChange={set('body')} /></label>
      <small className="muted">Write {'{name}'} to insert each person’s name. Guests without an account see “there”.</small>
      <button className="btn primary" disabled={busy || !f.title.trim() || !f.body.trim()} onClick={submit}>{busy ? 'Sending…' : 'Send notification'}</button>
    </div></>;
}
