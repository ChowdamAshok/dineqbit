import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Undo2, RotateCcw, Lightbulb, Eraser, Pencil, Play, Pause, Trophy } from 'lucide-react';
import { Collect } from './collect';
import { celebrate } from './juice';
export { Collect };
export { default as Ludo } from './ludo';

/* =====================  2048 — tiles slide and merge  ===================== */
let uid = 1;
const emptyCells = (tiles) => { const occ = new Set(tiles.filter(t => !t.dead).map(t => t.r * 4 + t.c)); return [...Array(16).keys()].filter(i => !occ.has(i)); };
const addTile = (tiles) => { const e = emptyCells(tiles); if (!e.length) return tiles; const i = e[Math.floor(Math.random() * e.length)]; return [...tiles, { id: uid++, v: Math.random() < .9 ? 2 : 4, r: i >> 2, c: i & 3, isNew: true }]; };
function slide(tiles, dir) { // 0 left, 1 right, 2 up, 3 down
  const live = tiles.filter(t => !t.dead).map(t => ({ ...t, isNew: false, merged: false })); let moved = false, gain = 0; const out = [];
  for (let line = 0; line < 4; line++) {
    const cells = live.filter(t => dir < 2 ? t.r === line : t.c === line).sort((a, b) => dir === 0 ? a.c - b.c : dir === 1 ? b.c - a.c : dir === 2 ? a.r - b.r : b.r - a.r); let pos = 0, last = null;
    for (const t of cells) {
      if (last && last.v === t.v && !last.merged) { gain += last.v * 2; last.v *= 2; last.merged = true; out.push({ ...t, r: last.r, c: last.c, dead: true }); moved = true; continue; }
      const [r, c] = dir === 0 ? [line, pos] : dir === 1 ? [line, 3 - pos] : dir === 2 ? [pos, line] : [3 - pos, line];
      if (t.r !== r || t.c !== c) moved = true; t.r = r; t.c = c; out.push(t); last = t; pos++;
    }
  }
  return { tiles: out, moved, gain };
}
const T2048 = { 2: ['#E9F2EC', '#2c4a3b'], 4: ['#D3E7DA', '#1f3d2e'], 8: ['#AED5BE', '#17342a'], 16: ['#82BFA0', '#10261d'], 32: ['#56A57F', '#fff'], 64: ['#2F8460', '#fff'], 128: ['#EBBB5A', '#3a2a06'], 256: ['#E3A735', '#fff'], 512: ['#CD8B1D', '#fff'], 1024: ['#A96E10', '#fff'], 2048: ['#1D5C45', '#fff'] };
export function G2048({ submit }) {
  const fresh = () => ({ tiles: addTile(addTile([])), score: 0, over: false, won: false, prev: null });
  const [g, setG] = useState(fresh), [best, setBest] = useState(+localStorage.getItem('dq_best2048') || 0), touch = useRef();
  const go = useCallback((d) => setG(p => { if (p.over) return p; const r = slide(p.tiles, d); if (!r.moved) return p; const tiles = addTile(r.tiles), score = p.score + r.gain, won = p.won || tiles.some(t => !t.dead && t.v >= 2048);
    const over = emptyCells(tiles).length === 0 && [0, 1, 2, 3].every(x => !slide(tiles, x).moved); return { tiles, score, won, over, prev: { tiles: p.tiles, score: p.score } }; }), []);
  useEffect(() => { const k = (e) => { const d = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3 }[e.key]; if (d !== undefined) { e.preventDefault(); go(d); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [go]);
  const record = useRef(best);
  useEffect(() => { if (g.won) celebrate('You made 2048!', 'Score ' + g.score, '🎉'); }, [g.won]);
  useEffect(() => { if (g.over && g.score > record.current) { celebrate('New high score!', String(g.score)); record.current = g.score; } }, [g.over]);
  useEffect(() => { if (g.score > best) { setBest(g.score); localStorage.setItem('dq_best2048', g.score); } }, [g.score]);
  return <div className="col" style={{ gap: 12 }}>
    <div className="row between"><div className="gstat"><small>Score</small><b>{g.score}</b></div><div className="gstat"><small>Best</small><b>{best}</b></div><div className="row" style={{ gap: 6 }}><button className="btn sm icon" disabled={!g.prev} onClick={() => setG(p => p.prev ? { ...p, tiles: p.prev.tiles, score: p.prev.score, prev: null, over: false } : p)} aria-label="Undo"><Undo2 className="ico sm" /></button><button className="btn sm icon" onClick={() => setG(fresh())} aria-label="New game"><RotateCcw className="ico sm" /></button></div></div>
    <div className="b2048" onTouchStart={e => touch.current = [e.touches[0].clientX, e.touches[0].clientY]} onTouchEnd={e => { const dx = e.changedTouches[0].clientX - touch.current[0], dy = e.changedTouches[0].clientY - touch.current[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 0) : (dy > 0 ? 3 : 2)); }}>
      {Array.from({ length: 16 }, (_, i) => <i key={i} className="bc" style={{ left: (2.5 + (i & 3) * 24.375) + '%', top: (2.5 + (i >> 2) * 24.375) + '%' }} />)}
      {g.tiles.map(t => { const [bg, fg] = T2048[t.v] || ['#14392b', '#fff']; return <div key={t.id} className={'t2' + (t.isNew ? ' new' : '') + (t.merged ? ' mg' : '') + (t.dead ? ' dead' : '')} style={{ left: (2.5 + t.c * 24.375) + '%', top: (2.5 + t.r * 24.375) + '%', background: bg, color: fg, fontSize: t.v >= 1024 ? 'clamp(15px,5vw,24px)' : t.v >= 128 ? 'clamp(18px,6vw,30px)' : 'clamp(22px,7.5vw,38px)' }}>{t.v}</div>; })}
      {(g.over || g.won) && <div className="gover"><b>{g.over ? 'No moves left' : 'You made 2048!'}</b><span>Score {g.score}</span></div>}</div>
    <p className="muted center" style={{ fontSize: 12.5 }}>Swipe or use the arrow keys</p>
    {(g.over || g.won) && <Collect game="2048" score={g.score} submit={submit} />}</div>;
}

/* =====================  Sudoku — unique puzzles, notes, hints  ===================== */
const rnd = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cands = (g, p) => { const r = (p / 9) | 0, c = p % 9, used = new Set(); for (let i = 0; i < 9; i++) { used.add(g[r * 9 + i]); used.add(g[i * 9 + c]); } const br = r - r % 3, bc = c - c % 3; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) used.add(g[(br + a) * 9 + bc + b]); return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(v => !used.has(v)); };
function countSol(g, limit) { let best = -1, bc = null; for (let p = 0; p < 81; p++) if (!g[p]) { const c = cands(g, p); if (!c.length) return 0; if (!bc || c.length < bc.length) { bc = c; best = p; if (c.length === 1) break; } } if (best < 0) return 1; let n = 0; for (const v of bc) { g[best] = v; n += countSol(g, limit - n); g[best] = 0; if (n >= limit) break; } return n; }
function fillGrid(g) { const p = g.indexOf(0); if (p < 0) return true; for (const v of rnd(cands(g, p))) { g[p] = v; if (fillGrid(g)) return true; g[p] = 0; } return false; }
function makePuzzle(clues) { const sol = Array(81).fill(0); fillGrid(sol); const puz = [...sol]; let filled = 81; for (const p of rnd([...Array(81).keys()])) { if (filled <= clues) break; const keep = puz[p]; puz[p] = 0; if (countSol([...puz], 2) !== 1) puz[p] = keep; else filled--; } return { sol, puz }; }
const LEVELS = { Easy: [40, 800], Medium: [32, 1200], Hard: [26, 1600] };
const fmt = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
export function Sudoku({ submit }) {
  const [lvl, setLvl] = useState('Easy'), [p, setP] = useState(null), [sel, setSel] = useState(-1), [notesOn, setNotesOn] = useState(false), [secs, setSecs] = useState(0), [hints, setHints] = useState(0), [miss, setMiss] = useState(0), [done, setDone] = useState(false);
  const start = (l = lvl) => { setP(null); setDone(false); setTimeout(() => { const { sol, puz } = makePuzzle(LEVELS[l][0]); setP({ sol, given: puz.map(v => v > 0), val: [...puz], notes: Array(81).fill(0) }); setSel(-1); setSecs(0); setHints(0); setMiss(0); }, 30); };
  useEffect(() => { start(); }, []);
  useEffect(() => { if (!p || done) return; const t = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(t); }, [p, done]);
  useEffect(() => {
    if (!done) return; const key = 'dq_sudoku_' + lvl, old = +localStorage.getItem(key) || 0, fast = !old || secs < old;
    if (fast) localStorage.setItem(key, secs);
    celebrate(fast ? 'New best time!' : 'Puzzle solved!', lvl + ' · ' + fmt(secs), '🧩');
  }, [done]);
  const put = (v) => { if (!p || sel < 0 || p.given[sel] || done) return; const val = [...p.val], notes = [...p.notes];
    if (notesOn && v) { notes[sel] ^= 1 << v; val[sel] = 0; } else { val[sel] = v; notes[sel] = 0; if (v && v !== p.sol[sel]) setMiss(m => m + 1);
      if (v) for (let i = 0; i < 81; i++) if (i !== sel && ((i / 9 | 0) === (sel / 9 | 0) || i % 9 === sel % 9 || ((i / 27 | 0) === (sel / 27 | 0) && (i % 9 / 3 | 0) === (sel % 9 / 3 | 0)))) notes[i] &= ~(1 << v); }
    const np = { ...p, val, notes }; setP(np); if (val.every((x, i) => x === p.sol[i])) setDone(true); };
  const hint = () => { if (!p || sel < 0 || p.given[sel] || p.val[sel] === p.sol[sel] || hints >= 3) return; setHints(h => h + 1); const val = [...p.val], notes = [...p.notes]; val[sel] = p.sol[sel]; notes[sel] = 0; setP({ ...p, val, notes }); if (val.every((x, i) => x === p.sol[i])) setDone(true); };
  useEffect(() => { const k = (e) => { if (e.key >= '1' && e.key <= '9') put(+e.key); else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') put(0); else if (e.key.startsWith('Arrow') && sel >= 0) { e.preventDefault(); setSel(s => e.key === 'ArrowLeft' ? (s % 9 ? s - 1 : s) : e.key === 'ArrowRight' ? (s % 9 < 8 ? s + 1 : s) : e.key === 'ArrowUp' ? (s > 8 ? s - 9 : s) : (s < 72 ? s + 9 : s)); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  const sv = p && sel >= 0 ? p.val[sel] : 0, left = (v) => 9 - (p ? p.val.filter(x => x === v).length : 0);
  const peer = (i) => sel >= 0 && i !== sel && ((i / 9 | 0) === (sel / 9 | 0) || i % 9 === sel % 9 || ((i / 27 | 0) === (sel / 27 | 0) && (i % 9 / 3 | 0) === (sel % 9 / 3 | 0)));
  const conflict = (i) => { const v = p.val[i]; if (!v || p.given[i]) return false; return v !== p.sol[i]; };
  return <div className="col" style={{ gap: 12 }}>
    <div className="row between"><div className="seg" style={{ flex: 1 }}>{Object.keys(LEVELS).map(l => <button key={l} className={lvl === l ? 'on' : ''} onClick={() => { setLvl(l); start(l); }}>{l}</button>)}</div><span className="badge" style={{ height: 30, fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>{fmt(secs)}</span></div>
    {!p ? <div className="sudo-load"><span className="spin" /> Making a fresh puzzle…</div> : <div className="sudoku">{p.val.map((v, i) => <button key={i} className={'sc' + (p.given[i] ? ' g' : '') + (i === sel ? ' sel' : peer(i) ? ' pr' : '') + (v && v === sv && i !== sel ? ' same' : '') + (conflict(i) ? ' bad' : '') + (i % 9 === 2 || i % 9 === 5 ? ' br' : '') + ((i / 9 | 0) === 2 || (i / 9 | 0) === 5 ? ' bb' : '')} onClick={() => setSel(i)}>
      {v ? v : p.notes[i] ? <span className="nts">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => <i key={n}>{p.notes[i] & (1 << n) ? n : ''}</i>)}</span> : ''}</button>)}</div>}
    <div className="row between" style={{ fontSize: 13, color: 'var(--ink-3)' }}><span>Mistakes: <b style={{ color: miss ? 'var(--warn)' : 'inherit' }}>{miss}</b></span><span>Hints used: {hints}/3</span></div>
    <div className="numpad">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => <button key={n} disabled={left(n) <= 0} onClick={() => put(n)}>{n}<small>{left(n)}</small></button>)}</div>
    <div className="row" style={{ gap: 8 }}><button className={'btn grow' + (notesOn ? ' soft' : '')} onClick={() => setNotesOn(!notesOn)}><Pencil className="ico sm" />Notes {notesOn ? 'on' : 'off'}</button><button className="btn grow" onClick={() => put(0)}><Eraser className="ico sm" />Erase</button><button className="btn grow" disabled={hints >= 3} onClick={hint}><Lightbulb className="ico sm" />Hint</button></div>
    {done && <div className="card pad col" style={{ alignItems: 'center', textAlign: 'center' }}><Trophy className="ico lg" style={{ color: 'var(--accent)' }} /><h3>Solved in {fmt(secs)}!</h3><Collect game="sudoku" score={Math.max(300, LEVELS[lvl][1] - hints * 150 - miss * 50)} submit={submit} /><button className="btn block" onClick={() => start()}>Play another</button></div>}</div>;
}

/* =====================  Snake  ===================== */
const N = 18;
export function Snake({ submit }) {
  const cv = useRef(), S = useRef(null), [ui, setUi] = useState({ score: 0, state: 'idle', best: +localStorage.getItem('dq_bestsnake') || 0 });
  const reset = () => { S.current = { body: [[9, 5], [9, 4], [9, 3]], dir: [0, 1], q: [], food: null, golden: false, eaten: 0, score: 0, speed: 150, last: 0, over: false }; spawn(); setUi(u => ({ ...u, score: 0, state: 'run' })); };
  const spawn = () => { const s = S.current; let f; do { f = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; } while (s.body.some(b => b[0] === f[0] && b[1] === f[1])); s.food = f; s.golden = s.eaten > 0 && s.eaten % 5 === 4; };
  const turn = (d) => { const s = S.current; if (!s || s.over) return; const l = s.q.length ? s.q[s.q.length - 1] : s.dir; if (d[0] === -l[0] && d[1] === -l[1] || (d[0] === l[0] && d[1] === l[1])) return; if (s.q.length < 3) s.q.push(d); };
  const D = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] };
  useEffect(() => { const k = (e) => { const d = { ArrowLeft: D.left, ArrowRight: D.right, ArrowUp: D.up, ArrowDown: D.down, a: D.left, d: D.right, w: D.up, s: D.down }[e.key]; if (d) { e.preventDefault(); if (!S.current || S.current.over) return; turn(d); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  useEffect(() => {
    if (ui.state !== 'run') return; let raf; const c = cv.current, x = c.getContext('2d'), W = c.width, cell = W / N;
    const draw = () => { const s = S.current; x.clearRect(0, 0, W, W); for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) { x.fillStyle = (r + q) % 2 ? '#E4EEE6' : '#DCE8DE'; x.fillRect(q * cell, r * cell, cell, cell); }
      const [fr, fc] = s.food; x.fillStyle = s.golden ? '#E2A64E' : '#D64545'; x.beginPath(); x.arc((fc + .5) * cell, (fr + .55) * cell, cell * (s.golden ? .42 : .36), 0, 7); x.fill(); x.fillStyle = '#2F8460'; x.beginPath(); x.ellipse((fc + .62) * cell, (fr + .15) * cell, cell * .12, cell * .07, -.6, 0, 7); x.fill();
      s.body.forEach(([r, q], i) => { const t = 1 - i / (s.body.length + 4); x.fillStyle = `hsl(${150 - (1 - t) * 20} ${55 + t * 10}% ${22 + (1 - t) * 22}%)`; const m = i === 0 ? 1 : 2; x.beginPath(); x.roundRect(q * cell + m, r * cell + m, cell - m * 2, cell - m * 2, cell * .32); x.fill(); });
      const [hr, hc] = s.body[0], ex = s.dir[1] === 0 ? [.3, .7] : [.62, .62], ey = s.dir[1] === 0 ? [.55 + s.dir[0] * .12, .55 + s.dir[0] * .12] : [.3, .7]; x.fillStyle = '#fff'; [0, 1].forEach(i => { x.beginPath(); x.arc((hc + ex[i]) * cell, (hr + ey[i]) * cell, cell * .11, 0, 7); x.fill(); }); x.fillStyle = '#111'; [0, 1].forEach(i => { x.beginPath(); x.arc((hc + ex[i] + s.dir[1] * .04) * cell, (hr + ey[i] + s.dir[0] * .04) * cell, cell * .05, 0, 7); x.fill(); }); };
    const tick = (t) => { const s = S.current; if (!s || s.over) return; if (t - s.last >= s.speed) { s.last = t; if (s.q.length) s.dir = s.q.shift(); const h = [s.body[0][0] + s.dir[0], s.body[0][1] + s.dir[1]];
        if (h[0] < 0 || h[1] < 0 || h[0] >= N || h[1] >= N || s.body.slice(0, -1).some(b => b[0] === h[0] && b[1] === h[1])) { s.over = true; setUi(u => { const best = Math.max(u.best, s.score); localStorage.setItem('dq_bestsnake', best); return { ...u, state: 'over', best }; }); draw(); return; }
        s.body.unshift(h); if (h[0] === s.food[0] && h[1] === s.food[1]) { s.score += s.golden ? 30 : 10; s.eaten++; s.speed = Math.max(70, 150 - s.eaten * 4); setUi(u => ({ ...u, score: s.score })); spawn(); } else s.body.pop(); }
      draw(); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [ui.state]);
  const record = useRef(ui.best);
  useEffect(() => { if (ui.state === 'over' && ui.score > record.current) { celebrate('New high score!', String(ui.score), '🐍'); record.current = ui.score; } }, [ui.state]);
  const touch = useRef(); const sw = (e) => { const dx = e.changedTouches[0].clientX - touch.current[0], dy = e.changedTouches[0].clientY - touch.current[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? D.right : D.left) : (dy > 0 ? D.down : D.up)); };
  return <div className="col" style={{ gap: 12 }}><div className="row between"><div className="gstat"><small>Score</small><b>{ui.score}</b></div><div className="gstat"><small>Best</small><b>{ui.best}</b></div></div>
    <div className="snakebox" onTouchStart={e => touch.current = [e.touches[0].clientX, e.touches[0].clientY]} onTouchEnd={sw}><canvas ref={cv} width="540" height="540" />
      {ui.state !== 'run' && <div className="gover"><b>{ui.state === 'over' ? 'Game over' : 'Snake'}</b>{ui.state === 'over' && <span>Score {ui.score}</span>}<button className="btn primary" onClick={reset}><Play className="ico sm" />{ui.state === 'over' ? 'Play again' : 'Start'}</button></div>}</div>
    <div className="dpad"><span /><button onClick={() => turn(D.up)} aria-label="Up"><ArrowUp className="ico" /></button><span /><button onClick={() => turn(D.left)} aria-label="Left"><ArrowLeft className="ico" /></button><button onClick={() => turn(D.down)} aria-label="Down"><ArrowDown className="ico" /></button><button onClick={() => turn(D.right)} aria-label="Right"><ArrowRight className="ico" /></button></div>
    <p className="muted center" style={{ fontSize: 12.5 }}>Swipe, use the arrows or the pad · golden apples are worth 3</p>
    {ui.state === 'over' && ui.score > 0 && <Collect game="snake" score={ui.score * 30} submit={submit} />}</div>;
}
export const __test = { slide, makePuzzle, countSol };
