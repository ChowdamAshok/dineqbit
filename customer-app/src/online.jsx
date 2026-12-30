import { useEffect, useState } from 'react';
import { call } from './api';
import { TK } from './session';
import './online.css';

const me = (name) => ({ device: localStorage.getItem('dq_device'), name, table: sessionStorage.getItem('dq_table') || '' });
export const ludoApi = (path, name, extra) => call('/api/ludo' + path, { method: 'POST', body: JSON.stringify({ ...me(name), ...extra }), headers: { 'X-Customer-Token': localStorage.getItem(TK()) || '' } });

/** While mounted you are visible to other tables and can receive invitations. */
export function useLobby(name) {
  const [lobby, setLobby] = useState({ players: [], invite: null, down: false });
  useEffect(() => {
    let on = true, timer;
    const beat = async () => {
      if (!document.hidden) try { const r = await ludoApi('/here', name); if (on) setLobby({ players: r.players || [], invite: r.invite || null, down: false }); }
      catch { if (on) setLobby(l => ({ ...l, down: true })); }
      if (on) timer = setTimeout(beat, 2500);
    };
    beat(); return () => { on = false; clearTimeout(timer); };
  }, [name]);
  return [lobby, () => setLobby(l => ({ ...l, invite: null }))];
}

export function InviteBanner({ invite, name, onAccept, onDone }) {
  useEffect(() => { if (invite) navigator.vibrate?.(200); }, [invite?.code]);
  if (!invite) return null;
  return <div className="ol-invite" role="alert"><span>🎲</span><div><b>{invite.name} · Table {invite.table}</b><small>wants to play Ludo with you</small></div>
    <button className="yes" onClick={() => { onDone(); onAccept(invite.code); }}>Play</button>
    <button onClick={() => { onDone(); ludoApi(`/rooms/${invite.code}/leave`, name).catch(() => {}); }} aria-label="Decline">✕</button></div>;
}

export function Invites({ name, onAccept }) {
  const [lobby, clear] = useLobby(name);
  return <InviteBanner invite={lobby.invite} name={name} onAccept={onAccept} onDone={clear} />;
}

export function OnlineLobby({ name, joinCode, onStart }) {
  const [lobby, clear] = useLobby(name);
  const [room, setRoom] = useState(null), [code, setCode] = useState(''), [size, setSize] = useState(2), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const enter = async (path, extra) => { if (busy) return; setBusy(true); setErr(''); try { setRoom(await ludoApi(path, name, extra)); } catch (e) { setErr(e.message); } setBusy(false); };
  const join = (c) => enter(`/rooms/${c}/join`);
  useEffect(() => { if (joinCode) join(joinCode); }, [joinCode]);
  useEffect(() => {
    if (!room) return;
    if (room.left) { setErr(room.left + ' left or declined.'); setRoom(null); return; }
    if (room.started) { onStart({ mode: 'online', n: room.players.length, code: room.code, seat: room.seat, names: room.players.map(p => `${p.name} · T${p.table}`) }); return; }
    const t = setTimeout(() => ludoApi(`/rooms/${room.code}/sync`, name).then(setRoom).catch(e => { setErr(e.message); setRoom(null); }), 1500);
    return () => clearTimeout(t);
  }, [room]);

  if (room) return <div className="col" style={{ gap: 12, textAlign: 'center' }}>
    <div className="ol-radar"><span>🎲</span></div>
    <div><small className="muted">Game code</small><div className="ol-code">{room.code}</div></div>
    <p className="sub">Waiting for players · {room.players.length}/{room.size}</p>
    {room.players.map((p, i) => <div key={i} className="ol-row"><b>{p.name}</b><small>Table {p.table}</small></div>)}
    <button className="btn block" onClick={() => navigator.share ? navigator.share({ text: `Join my Ludo game at table ${me(name).table}. Code: ${room.code}` }).catch(() => {}) : navigator.clipboard?.writeText(room.code)}>Share code</button>
    {room.seat === 0 && room.players.length > 1 && <button className="btn primary block" onClick={() => enter(`/rooms/${room.code}/sync`, { start: true })}>Start with {room.players.length} players</button>}
    <button className="btn ghost block" onClick={() => { ludoApi(`/rooms/${room.code}/leave`, name).catch(() => {}); setRoom(null); }}>Cancel</button></div>;

  const pick = lobby.players[Math.floor(Math.random() * lobby.players.length)];
  return <div className="col" style={{ gap: 12 }}>
    <InviteBanner invite={lobby.invite} name={name} onAccept={join} onDone={clear} />
    <button className="btn primary xl block" disabled={!pick || busy} onClick={() => enter('/rooms', { to: pick.id })}>🎯 {pick ? 'Challenge a random table' : 'No one else is here yet'}</button>
    {lobby.players.map(p => <div key={p.id} className="ol-row"><div><b>{p.name}</b><small> Table {p.table}</small></div><button className="btn soft sm" disabled={busy} onClick={() => enter('/rooms', { to: p.id })}>Invite</button></div>)}
    <div className="lbl">Or create a game code</div>
    <div className="seg">{[2, 3, 4].map(v => <button key={v} className={size === v ? 'on' : ''} onClick={() => setSize(v)}>{v} players</button>)}</div>
    <button className="btn block" disabled={busy} onClick={() => enter('/rooms', { size })}>Create code</button>
    <div className="coupon"><input className="input" placeholder="Friend's code" maxLength={5} value={code} onChange={e => setCode(e.target.value.toUpperCase())} /><button className="btn primary" disabled={code.length < 5 || busy} onClick={() => join(code)}>Join</button></div>
    {(err || lobby.down) && <p role="alert" style={{ color: '#c0392b', fontSize: 13.5 }}>{err || 'Online play is not reachable right now.'}</p>}</div>;
}
