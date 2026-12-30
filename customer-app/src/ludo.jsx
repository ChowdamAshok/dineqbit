import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Users, Bot, Trophy } from 'lucide-react';
import { Collect } from './collect';
import { OnlineLobby, ludoApi } from './online';
import { beep, celebrate, muted } from './juice';
import Die from './die';

/* ---------- board geometry (15 x 15 cells, 10 units each) ---------- */
const LOOP = [[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
const COL = {
  R: { name: 'Red', c: '#E5383B', d: '#A4161A', start: 0, yard: [0, 0], home: [[7,1],[7,2],[7,3],[7,4],[7,5]], fin: [7, 6.4], dx: [0, 1] },
  G: { name: 'Green', c: '#2BA84A', d: '#1B7A34', start: 13, yard: [0, 9], home: [[1,7],[2,7],[3,7],[4,7],[5,7]], fin: [6.4, 7], dx: [1, 0] },
  Y: { name: 'Yellow', c: '#F5C400', d: '#B38F00', start: 26, yard: [9, 9], home: [[7,13],[7,12],[7,11],[7,10],[7,9]], fin: [7, 7.6], dx: [0, 1] },
  B: { name: 'Blue', c: '#1E96F0', d: '#1368AB', start: 39, yard: [9, 0], home: [[13,7],[12,7],[11,7],[10,7],[9,7]], fin: [7.6, 7], dx: [1, 0] },
};
const SAFE = new Set([0, 13, 26, 39, 8, 21, 34, 47]), STARS = [8, 21, 34, 47], SLOT = [[2, 2], [2, 4], [4, 2], [4, 4]];
const U = 10;
/** Where a token is, in cell units [row, column]. step: -1 yard, 0..50 track, 51..55 home column, 56 finished. */
function place(color, step, i) {
  const k = COL[color];
  if (step < 0) return [k.yard[0] + SLOT[i][0], k.yard[1] + SLOT[i][1]];
  if (step <= 50) { const [r, c] = LOOP[(k.start + step) % 52]; return [r + .5, c + .5]; }
  if (step <= 55) { const [r, c] = k.home[step - 51]; return [r + .5, c + .5]; }
  const o = (i - 1.5) * .3; return [k.fin[0] + k.dx[0] * o, k.fin[1] + k.dx[1] * o];
}
const canMove = (s, v) => s === -1 ? v === 6 : s + v <= 56;
const clone = (t) => Object.fromEntries(Object.entries(t).map(([k, a]) => [k, [...a]]));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function Board({ order, tokens: real, movable, onPick }) {
  // tokens walk square by square, including moves that arrive from another phone
  const [tokens, setShown] = useState(real), [fx, setFx] = useState(null), before = useRef(real);
  useEffect(() => {
    if (order.every(c => real[c].every((v, i) => v === tokens[c][i]))) return;
    const t = setTimeout(() => { beep(420); setShown(o => Object.fromEntries(order.map(c => [c, o[c].map((v, i) => { const to = real[c][i]; return to < v ? to : v === to ? v : v < 0 ? 0 : v + 1; })]))); }, 120);
    return () => clearTimeout(t);
  }, [real, tokens]);
  useEffect(() => {
    const old = before.current; before.current = real;
    order.forEach(c => real[c].forEach((v, i) => {
      const was = old[c][i];
      if (was >= 0 && v === -1) { setFx({ id: Date.now(), p: place(c, was, i), text: '💥', say: 'CAPTURED!', color: COL[c].c }); beep(300, 200, 120); navigator.vibrate?.(150); }
      else if (v === 56 && was !== 56) { setFx({ id: Date.now(), p: [7, 7], text: '⭐', say: 'HOME!', color: COL[c].c }); beep(660, 880, 1100); }
    }));
  }, [real]);
  useEffect(() => { if (!fx) return; const t = setTimeout(() => setFx(null), 1200); return () => clearTimeout(t); }, [fx]);
  const cells = [];
  LOOP.forEach(([r, c], idx) => cells.push(<rect key={'l' + idx} x={c * U} y={r * U} width={U} height={U} fill={[0, 13, 26, 39].includes(idx) ? Object.values(COL).find(v => v.start === idx).c : '#fff'} stroke="#cfd4cf" strokeWidth=".35" />));
  Object.entries(COL).forEach(([k, v]) => v.home.forEach(([r, c], i) => cells.push(<rect key={k + 'h' + i} x={c * U} y={r * U} width={U} height={U} fill={v.c} stroke="#ffffff55" strokeWidth=".35" />)));
  const groups = {}; order.forEach(col => tokens[col].forEach((s, i) => { const p = place(col, s, i), key = s < 0 ? col + 'y' + i : p.join(','); (groups[key] = groups[key] || []).push({ col, i, s, p }); }));
  const star = (x, y) => <polygon points={[0, 1, 2, 3, 4].map(k => { const a = -Math.PI / 2 + k * 4 * Math.PI / 5; return (x + Math.cos(a) * 3.3).toFixed(2) + ',' + (y + Math.sin(a) * 3.3).toFixed(2); }).join(' ')} fill="#b9bfb9" />;
  return <>{fx && <div className="lshout" key={fx.id}><b>{fx.say}</b></div>}<svg viewBox="0 0 150 150" className={'lboard' + (fx?.say === 'CAPTURED!' ? ' shake' : '')} role="img" aria-label="Ludo board">
    <defs>{Object.entries(COL).map(([k, v]) => <radialGradient key={k} id={'g' + k} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset=".35" stopColor={v.c} /><stop offset="1" stopColor={v.d} /></radialGradient>)}</defs>
    <rect width="150" height="150" rx="5" fill="#fff" />
    {Object.entries(COL).map(([k, v]) => <g key={k}><rect x={v.yard[1] * U} y={v.yard[0] * U} width={6 * U} height={6 * U} fill={v.c} /><rect x={(v.yard[1] + 1) * U} y={(v.yard[0] + 1) * U} width={4 * U} height={4 * U} rx="3" fill="#fff" />{SLOT.map(([a, b], i) => <circle key={i} cx={(v.yard[1] + b) * U} cy={(v.yard[0] + a) * U} r="4.3" fill={v.c} opacity=".22" />)}</g>)}
    {cells}
    {STARS.map(i => <g key={i}>{star((LOOP[i][1] + .5) * U, (LOOP[i][0] + .5) * U)}</g>)}
    <polygon points="60,60 60,90 75,75" fill={COL.R.c} /><polygon points="60,60 90,60 75,75" fill={COL.G.c} /><polygon points="90,60 90,90 75,75" fill={COL.Y.c} /><polygon points="60,90 90,90 75,75" fill={COL.B.c} />
    {[['→', 7, 0, COL.R.c], ['↓', 0, 7, COL.G.c], ['←', 7, 14, COL.Y.c], ['↑', 14, 7, COL.B.c]].map(([t, r, c, f]) => <text key={t} x={(c + .5) * U} y={(r + .5) * U + 2.2} textAnchor="middle" fontSize="7" fontWeight="700" fill={f}>{t}</text>)}
    {Object.values(groups).flatMap(g => g.map((t, n) => { const off = (n - (g.length - 1) / 2) * 2.8, x = t.p[1] * U + (t.s >= 0 ? off : 0), y = t.p[0] * U, can = movable.some(m => m.col === t.col && m.i === t.i);
      return <g key={t.col + t.i} className={'pin' + (can ? ' can' : '')} style={{ transform: `translate(${x}px,${y}px)`, cursor: can ? 'pointer' : 'default' }} onClick={() => can && onPick(t.col, t.i)}>
        {can && <circle r="6.2" className="pin-ring" fill="none" stroke="#fff" strokeWidth="1.2" />}<g key={t.s} className="hop"><ellipse cy="3.9" rx="3.2" ry="1.1" fill="rgba(0,0,0,.28)" />
        <path d="M0,3.7 C-1.3,1.9 -3.9,.3 -3.9,-2.3 A3.9,3.9 0 0 1 3.9,-2.3 C3.9,.3 1.3,1.9 0,3.7Z" fill={`url(#g${t.col})`} stroke={COL[t.col].d} strokeWidth=".5" /><circle cy="-2.3" r="1.9" fill="#fff" opacity=".95" /><circle cy="-2.3" r="1" fill={COL[t.col].c} />
        </g><circle r="6" fill="transparent" /></g>; }))}
    {fx && <g key={fx.id} className="boom" transform={`translate(${(fx.p[1]) * U},${fx.p[0] * U})`} style={{ pointerEvents: 'none' }}><circle stroke={fx.color} /><circle stroke="#ffd766" style={{ animationDelay: '.15s' }} /><text textAnchor="middle" y="4">{fx.text}</text></g>}
  </svg></>;
}

function Setup({ me, joinCode, onStart }) {
  const [n, setN] = useState(2), [mode, setMode] = useState(joinCode ? 'online' : 'bot'), [names, setNames] = useState([me || '', '', '', '']);
  const start = () => onStart({ n, mode, names: Array.from({ length: n }, (_, i) => names[i].trim() || (i === 0 ? me || 'You' : mode === 'bot' ? (n === 2 ? 'Computer' : 'Computer ' + i) : 'Player ' + (i + 1))) });
  return <div className="card pad col" style={{ gap: 14 }}><div><h3 style={{ fontSize: 20 }}>Ludo</h3><p className="sub" style={{ fontSize: 14, marginTop: 4 }}>Roll a 6 to leave your yard. First to bring all 4 tokens home wins.</p></div>
    <div className="seg">{[['bot', 'Computer'], ['local', 'This phone'], ['online', 'Online']].map(([k, t]) => <button key={k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{t}</button>)}</div>
    {mode === 'online' ? <OnlineLobby name={me} joinCode={joinCode} onStart={onStart} /> : <>
      <div className="seg">{[2, 3, 4].map(v => <button key={v} className={n === v ? 'on' : ''} onClick={() => setN(v)}>{v} players</button>)}</div>
      {Array.from({ length: mode === 'local' ? n : 1 }, (_, i) => <label key={i} className="row" style={{ gap: 10 }}><i style={{ width: 16, height: 16, flex: 'none', borderRadius: 9, background: COL[(n === 2 ? ['R', 'Y'] : ['R', 'G', 'Y', 'B'])[i]].c }} /><input className="input grow" maxLength={14} placeholder={'Player ' + (i + 1) + ' name'} value={names[i]} onChange={e => setNames(a => a.map((x, j) => j === i ? e.target.value : x))} /></label>)}
      <button className="btn primary xl block" onClick={start}>Start game</button><p className="muted" style={{ fontSize: 12.5 }}>{mode === 'bot' ? 'Win to earn coins.' : 'Friendly game, no coins.'}</p></>}</div>;
}

function Match({ cfg, me, submit, onExit }) {
  const online = cfg.mode === 'online', order = cfg.n === 2 ? ['R', 'Y'] : ['R', 'G', 'Y', 'B'].slice(0, cfg.n), bots = order.map((c, i) => cfg.mode === 'bot' && i > 0);
  const names = cfg.names;
  const R = useRef({ tokens: Object.fromEntries(order.map(c => [c, [-1, -1, -1, -1]])), turn: 0, phase: 'roll', die: null, rolling: false, movable: [], msg: '', winner: -1, sixes: 0, seq: 0 });
  const [st, setSt] = useState(R.current), alive = useRef(true); const kick = useRef(), dirty = useRef(false), [gone, setGone] = useState('');
  const upd = (p) => { const driving = online && R.current.turn === cfg.seat; R.current = { ...R.current, ...p, seq: R.current.seq + 1 }; if (driving) { dirty.current = true; kick.current?.(); } if (alive.current) setSt(R.current); };
  // online: the player whose turn it is sends the board; everyone else copies it
  useEffect(() => {
    if (!online) return; let on = true, timer;
    let flying = false;
    const sync = async () => {
      if (flying) return; flying = true; clearTimeout(timer);
      const send = dirty.current ? R.current : undefined; dirty.current = false;
      try {
        const r = await ludoApi(`/rooms/${cfg.code}/sync`, me, send ? { state: send } : {});
        if (!on) return;
        if (r.left) return setGone(r.left + ' left the game.');
        if (r.state && r.state.seq > R.current.seq) { R.current = r.state; setSt(r.state); }
        setGone('');
      } catch (e) { if (send) dirty.current = true; if (on) setGone(e.message); }
      flying = false; if (on) timer = setTimeout(sync, dirty.current ? 40 : 650);
    };
    kick.current = () => { clearTimeout(timer); timer = setTimeout(sync, 40); };
    sync(); return () => { on = false; clearTimeout(timer); };
  }, []);
  useEffect(() => () => { alive.current = false; }, []);
  const [quiet, setQuiet] = useState(muted());
  useEffect(() => { if (st.die === 6 && !st.rolling) { const t = setTimeout(() => beep(784, 1047), 650); return () => clearTimeout(t); } }, [st.die, st.rolling]);
  useEffect(() => {
    if (st.winner < 0) return;
    const won = online ? st.winner === cfg.seat : !bots[st.winner];
    if (won) celebrate(names[st.winner] + ' wins!', 'Ludo champion'); else celebrate(names[st.winner] + ' wins', 'Rematch? You have got this.', '🎲');
  }, [st.winner]);

  const endTurn = (extra) => { const s = R.current; if (!extra) upd({ turn: (s.turn + 1) % order.length, sixes: 0 }); upd({ phase: 'roll', movable: [] }); };
  const pick = (color, can, v) => { const t = R.current.tokens, k = COL[color];
    const sc = (i) => { const s = t[color][i], ns = s === -1 ? 0 : s + v; let x = ns; if (ns === 56) x += 200; if (s === -1) x += 60;
      if (ns <= 50) { const idx = (k.start + ns) % 52; if (SAFE.has(idx)) x += 25; else if (order.some(o => o !== color && t[o].some(s2 => s2 >= 0 && s2 <= 50 && (COL[o].start + s2) % 52 === idx))) x += 120; }
      if (s >= 0 && s <= 50 && !SAFE.has((k.start + s) % 52)) x += 8; return x + Math.random() * 3; };
    return can.map(i => [i, sc(i)]).sort((a, b) => b[1] - a[1])[0][0]; };
  const doMove = async (color, i, v) => {
    const turn = R.current.turn; upd({ phase: 'anim', movable: [], msg: '' }); const t = clone(R.current.tokens), s = t[color][i];
    const path = s === -1 ? [0] : Array.from({ length: v }, (_, k) => s + 1 + k);
    for (const ns of path) { t[color][i] = ns; upd({ tokens: clone(t) }); await sleep(s === -1 ? 260 : 160); if (!alive.current) return; }
    const ns = t[color][i]; let cap = false;
    if (ns >= 0 && ns <= 50) { const idx = (COL[color].start + ns) % 52; if (!SAFE.has(idx)) order.forEach(o => { if (o !== color) t[o] = t[o].map(s2 => (s2 >= 0 && s2 <= 50 && (COL[o].start + s2) % 52 === idx) ? (cap = true, -1) : s2); }); }
    if (cap) { upd({ tokens: clone(t), msg: names[turn] + ' sent a token home!' }); await sleep(600); if (!alive.current) return; }
    if (t[color].every(x => x === 56)) { upd({ tokens: clone(t), winner: turn, phase: 'over', msg: names[turn] + ' wins!' }); return; }
    endTurn(v === 6 || cap || ns === 56);
  };
  const roll = async () => {
    const s0 = R.current; if (online && s0.turn !== cfg.seat) return; if (s0.phase !== 'roll' || s0.winner >= 0) return; upd({ phase: 'rolling', rolling: true, movable: [], msg: '' });
    for (let k = 0; k < 8; k++) { upd({ die: 1 + Math.floor(Math.random() * 6) }); await sleep(112); if (!alive.current) return; }
    const v = 1 + Math.floor(Math.random() * 6), s = R.current, color = order[s.turn]; upd({ die: v, rolling: false, sixes: v === 6 ? s.sixes + 1 : 0 }); await sleep(700); if (!alive.current) return;
    if (v === 6 && R.current.sixes >= 3) { upd({ msg: 'Three sixes in a row — turn passes' }); await sleep(1000); return endTurn(false); }
    const can = [0, 1, 2, 3].filter(i => canMove(R.current.tokens[color][i], v));
    if (!can.length) { upd({ msg: names[s.turn] + ' rolled ' + v + ' — no move' }); await sleep(950); return endTurn(false); }
    upd({ phase: 'move', movable: can.map(i => ({ col: color, i })), msg: bots[s.turn] || can.length === 1 ? '' : 'Tap a glowing token to move ' + v });
    if (bots[s.turn] || can.length === 1) { await sleep(bots[s.turn] ? 700 : 450); if (!alive.current) return; doMove(color, bots[s.turn] ? pick(color, can, v) : can[0], v); }
  };
  useEffect(() => { if (st.phase === 'roll' && st.winner < 0 && bots[st.turn]) { const t = setTimeout(roll, 850); return () => clearTimeout(t); } }, [st.phase, st.turn]);
  const color = order[st.turn], k = COL[color], mine = online ? st.turn === cfg.seat : !bots[st.turn];
  return <div className="col" style={{ gap: 12 }}>
    <div className="lplayers">{order.map((c, i) => <div key={c} className={'lp' + (i === st.turn && st.winner < 0 ? ' on' : '')} style={{ '--pc': COL[c].c }}><i />{names[i]}<b>{st.tokens[c].filter(x => x === 56).length}/4</b></div>)}</div>
    {gone && <div className="card pad" role="alert">{gone}</div>}
    <Board order={order} tokens={st.tokens} movable={mine ? st.movable : []} onPick={(c, i) => st.phase === 'move' && mine && doMove(c, i, st.die)} />
    {st.winner < 0 ? <div className="lcontrols"><Die v={st.die} rolling={st.rolling} color={k.c} disabled={st.phase !== 'roll' || !mine} onClick={roll} />
      <div className="grow"><b style={{ color: k.d }}>{mine ? (cfg.mode !== 'local' ? 'Your turn' : names[st.turn] + "'s turn") : names[st.turn] + (online ? '’s turn' : ' is playing…')}</b><div className="sub" style={{ fontSize: 13.5, minHeight: 20 }}>{(mine || !st.msg.startsWith('Tap') ? st.msg : '') || (st.phase === 'roll' && mine ? 'Tap the dice to roll' : '')}</div></div></div>
      : <div className="card pad col" style={{ alignItems: 'center', textAlign: 'center' }}><Trophy className="ico lg" style={{ color: 'var(--accent)' }} /><h3>{names[st.winner]} wins!</h3>{cfg.mode === 'bot' ? <Collect game="ludo" score={st.winner === 0 ? 1000 : 200} submit={submit} label={st.winner === 0 ? 'Collect your win coins' : 'Collect coins'} /> : <span className="sub">Great game!</span>}</div>}
    <div className="row" style={{ gap: 8 }}><button className="btn block" onClick={onExit}><RotateCcw className="ico sm" />New game</button><button className="btn" aria-label={quiet ? 'Turn sound on' : 'Turn sound off'} onClick={() => { localStorage.setItem('dq_mute', quiet ? '0' : '1'); setQuiet(!quiet); }}>{quiet ? '🔇' : '🔊'}</button></div></div>;
}
export default function Ludo({ submit, me, join }) {
  const [cfg, setCfg] = useState(null); const [k, setK] = useState(0), [used, setUsed] = useState('');
  return cfg ? <Match key={k} cfg={cfg} me={me} submit={submit} onExit={() => { if (cfg.mode === 'online') ludoApi(`/rooms/${cfg.code}/leave`, me).catch(() => {}); setCfg(null); setK(k + 1); }} />
    : <Setup key={join || 'x'} me={me} joinCode={join !== used ? join : ''} onStart={(c) => { setUsed(join); setCfg(c); }} />;
}
export const __test = { place, LOOP, COL, canMove, SAFE };
