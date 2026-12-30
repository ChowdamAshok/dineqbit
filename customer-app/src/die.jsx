import { useEffect, useRef, useState } from 'react';
import { beep } from './juice';
import './die.css';

const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
// cube rotation [x, y] that brings each number to the front
const SHOW = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };

export default function Die({ v, rolling, color, onClick, disabled }) {
  const [turns, setTurns] = useState(0), last = useRef(v || 1);
  if (v && !rolling) last.current = v; // faces flickering during a roll are ignored
  useEffect(() => { if (rolling) { setTurns(t => t + 1); beep(220, 300, 260, 340); } }, [rolling]);
  const [x, y] = SHOW[last.current];
  return <button className={'d3' + (rolling ? ' go' : '') + (!disabled && !rolling ? ' ready' : '')} style={{ '--dc': color }} onClick={onClick} disabled={disabled} aria-label={'Roll the dice' + (v && !rolling ? ', showing ' + v : '')}>
    <span className="d3-shadow" />
    <span className="d3-toss"><span className="d3-tilt">
      <span className="d3-cube" style={{ transform: `rotateX(${x + turns * 720}deg) rotateY(${y + turns * 360}deg)` }}>
        {[1, 2, 3, 4, 5, 6].map(n => <span key={n} className={'d3-face f' + n}>{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[n].includes(i) ? 'on' : ''} />)}</span>)}
      </span></span></span></button>;
}
