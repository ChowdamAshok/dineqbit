import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, Gift, Lock, X } from 'lucide-react';
import './streak.css';

/** Membership-style streak page: progress dial, the two rewards and a road of visit days. */
export default function StreakPage({ user, goal, onClose, onLogin }) {
  const total = goal * 2, done = Math.min(total, (user?.stamps || 0) + (user?.round ? goal : 0));
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, []);
  const pts = Array.from({ length: total }, (_, i) => [150 + Math.sin(i * 1.1) * 88, 40 + i * 70]);
  const line = (n) => pts.slice(0, n).map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = pts[i - 1]; return `C${px} ${(py + y) / 2} ${x} ${(py + y) / 2} ${x} ${y}`; }).join('');
  const next = done < goal ? goal : total;
  return createPortal(<div className="sk" role="dialog" aria-label="Your streak"><div className="sk-in">
    <header><span>DineQbit Rewards</span><button onClick={onClose} aria-label="Close"><X size={18} /></button></header>
    <div className="sk-dial"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" /><circle cx="60" cy="60" r="52" className="v" pathLength="100" style={{ strokeDasharray: `${(done / total) * 100} 100` }} /></svg><div><b>{done}</b><small>of {total} visit days</small></div></div>
    <p className="sk-lead">{done >= total ? 'Both rewards unlocked.' : `${next - done} more visit day${next - done === 1 ? '' : 's'} to your next free starter`}</p>
    {!user && <button className="sk-cta" onClick={onLogin}>Log in to start earning</button>}
    {user?.freeStarters > 0 && <p className="sk-won"><Gift size={16} /> {user.freeStarters} free starter ready. Add a starter to your cart.</p>}
    <div className="sk-rewards">{[goal, total].map((n, k) => <div key={n} className={done >= n ? 'got' : ''}><i>{done >= n ? <Check size={18} /> : <Lock size={16} />}</i><b>{k ? 'Second' : 'First'} free starter</b><small>{Math.min(done, n)} / {n} visits</small><s><em style={{ width: Math.min(100, (done / n) * 100) + '%' }} /></s></div>)}</div>
    <h4>Your journey</h4>
    <svg className="sk-road" viewBox={`0 0 300 ${total * 70 + 20}`}>
      <defs><linearGradient id="skG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fbe7a2" /><stop offset="1" stopColor="#c79a2b" /></linearGradient></defs>
      <path d={line(total)} className="sk-base" /><path d={line(total)} className="sk-flow" />
      {done > 1 && <path d={line(done)} className="sk-done" pathLength="1" />}
      {pts.map(([x, y], i) => { const n = i + 1, gift = n === goal || n === total, on = n <= done;
        return <g key={n} transform={`translate(${x} ${y})`}><g className={'sk-node' + (on ? ' on' : '') + (gift ? ' gift' : '') + (n === done + 1 ? ' next' : '')} style={{ '--i': i }}>
          <circle r={gift ? 24 : 17} />{gift ? <Gift x="-11" y="-11" size={22} /> : on ? <Check x="-8" y="-8" size={16} strokeWidth={3} /> : <text y="4">{n}</text>}</g></g>; })}
    </svg>
    <p className="sk-note">One visit counts per day. Missed days don’t reset your progress. Fewer than 4 visits lapse when a new month starts.</p>
  </div></div>, document.body);
}
