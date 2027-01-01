import { useEffect, useState } from 'react';
import { call } from './api';
import { TK } from './session';

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iphone = () => /iphone|ipad/i.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches;
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const send = (sub) => { const j = sub.toJSON(); return call('/api/push/subscribe', { method: 'POST', body: JSON.stringify({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }), headers: { 'X-Customer-Token': localStorage.getItem(TK()) || '' } }); };
const current = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();

let pending;
export function startNotifications() {
  pending = pending || (async () => {
    localStorage.removeItem('dq_notify_off');
    if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications are blocked. Allow them in your browser settings.');
    await navigator.serviceWorker.register('/sw.js');
    const reg = await navigator.serviceWorker.ready;
    const { key } = await call('/api/push/key'), want = bytes(key);
    let sub = await reg.pushManager.getSubscription();
    const have = sub && new Uint8Array(sub.options?.applicationServerKey || []);
    if (sub && (have.length !== want.length || have.some((v, i) => v !== want[i]))) { await sub.unsubscribe(); sub = null; } // made with another key
    await send(sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want }));
  })().finally(() => { pending = null; });
  return pending;
}

export async function stopNotifications() {
  localStorage.setItem('dq_notify_off', '1');
  const sub = supported() && await current(); if (!sub) return;
  await call('/api/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  await sub.unsubscribe();
}

/** Opt-in card. Nothing is sent to anyone who has not pressed the button and allowed it. */
export default function Notify() {
  const [on, setOn] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  // re-send an existing subscription so it is linked to whoever is logged in now
  useEffect(() => { if (supported()) current().then((s) => { if (s && Notification.permission === 'granted') { setOn(true); send(s).catch((e) => setMsg('Could not register this phone: ' + e.message)); } }).catch(() => {}); }, []);
  if (!supported() && !iphone()) return null;
  const start = async () => {
    setBusy(true); setMsg('');
    try {
      await startNotifications(); setOn(true);
    } catch (e) { setMsg(e.message); }
    setOn(!!await current().catch(() => null));
    setBusy(false);
  };
  const stop = async () => {
    setBusy(true); setMsg('');
    try { await stopNotifications(); setOn(false); } catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  return <div className="card pad col" style={{ gap: 8 }}><b>🔔 Offers and reminders{supported() && <span style={{ float: 'right', color: on ? '#1D7A4F' : '#888' }}>{on ? '● On' : '○ Off'}</span>}</b>
    {!supported() ? <p className="muted" style={{ fontSize: 13.5 }}>On iPhone: tap Share, then “Add to Home Screen”, and open DineQbit from that icon.</p> : <>
      <p className="muted" style={{ fontSize: 13.5 }}>{on ? 'Notifications are on for this phone.' : 'Get this restaurant’s offers on your phone. You can turn it off any time.'}</p>
      <button className={'btn block' + (on ? '' : ' primary')} disabled={busy} onClick={on ? stop : start}>{busy ? 'Please wait…' : on ? 'Turn off' : 'Turn on notifications'}</button></>}
    {msg && <p role="alert" style={{ color: '#c0392b', fontSize: 13 }}>{msg}</p>}
    {msg && on && <button className="btn block" disabled={busy} onClick={start}>Try again</button>}</div>;
}

/** Asks once after the table is scanned. The browser's own question only appears after "Allow". */
export function NotifyPrompt() {
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => {
    if (supported() && Notification.permission === 'granted') {
      if (!localStorage.getItem('dq_notify_off')) startNotifications().catch((e) => console.warn('Notifications:', e.message));
      return;
    }
    const later = +localStorage.getItem('dq_notify_later') || 0;
    if (Date.now() - later < 3 * 86400000 || !(supported() ? Notification.permission !== 'denied' : iphone())) return;
    let t, on = true;
    (supported() ? current() : Promise.resolve(null)).then((s) => { if (on && !s) t = setTimeout(() => setShow(true), 1200); });
    return () => { on = false; clearTimeout(t); };
  }, []);
  if (!show) return null;
  const close = () => { localStorage.setItem('dq_notify_later', String(Date.now())); setShow(false); };
  const allow = async () => { setBusy(true); setMsg(''); try { await startNotifications(); setShow(false); } catch (e) { setMsg(e.message); setBusy(false); } };
  return <div role="dialog" aria-label="Allow notifications" style={{ position: 'fixed', inset: 0, zIndex: 420, background: '#0008', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 12 }}>
    <div className="card pad col" style={{ width: '100%', maxWidth: 460, gap: 10, textAlign: 'center', color: 'var(--ink)' }}>
      <div style={{ fontSize: 40 }}>🔔</div><b style={{ fontSize: 18 }}>Get offers from this restaurant?</b>
      <p className="muted" style={{ fontSize: 14 }}>{supported() ? 'Special offers and reminders on your phone. Turn them off any time in your profile.' : 'On iPhone: tap Share, then “Add to Home Screen”, and open DineQbit from that icon.'}</p>
      {msg && <p role="alert" style={{ color: '#c0392b', fontSize: 13 }}>{msg}</p>}
      {supported() && <button className="btn primary block" disabled={busy} onClick={allow}>{busy ? 'Please wait…' : 'Allow notifications'}</button>}
      <button className="btn ghost block" onClick={close}>Not now</button></div></div>;
}
