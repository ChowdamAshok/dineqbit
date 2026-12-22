import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Timer, ShoppingBag } from 'lucide-react';
import { money } from './api';
import { eff, emoji } from './session';
import { Pic, VegDot, Stars } from './parts';

/** The menu as a book: swipe (or use the arrows) to turn the pages. One dish per page. */
export default function BookView({ items, cfg, fb, Stepper, open, onCart, count }) {
  const pages = useMemo(() => [{ t: 'cover' }, ...items.map(m => ({ t: 'dish', m })), { t: 'end' }], [items]);
  const N = pages.length, [cur, setCur] = useState(0), [drag, setDrag] = useState(null), box = useRef(), st = useRef(null), dragged = useRef(false);
  useEffect(() => { setCur(0); }, [items.map(m => m.id).join()]);
  const clamp = (v) => Math.max(0, Math.min(N - 1, v)), go = (v) => setCur(clamp(v));
  useEffect(() => { const k = (e) => { if (e.key === 'ArrowRight') go(cur + 1); else if (e.key === 'ArrowLeft') go(cur - 1); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [cur, N]);

  const down = (e) => { dragged.current = false; st.current = { x: e.clientX, t: performance.now(), id: e.pointerId, moved: false }; };
  const move = (e) => {
    const s = st.current; if (!s) return; const dx = e.clientX - s.x, W = box.current.clientWidth;
    if (!s.moved && Math.abs(dx) > 9) { s.moved = true; try { box.current.setPointerCapture(s.id); } catch {} }
    if (!s.moved) return;
    if (dx < 0 && cur < N - 1) setDrag({ idx: cur, p: Math.min(1, -dx / W * 1.15) });
    else if (dx > 0 && cur > 0) setDrag({ idx: cur - 1, p: 1 - Math.min(1, dx / W * 1.15) });
    else setDrag(null);
  };
  const up = (e) => {
    const s = st.current; st.current = null; if (!s || !s.moved) return; dragged.current = true; setTimeout(() => { dragged.current = false; }, 80); const dx = e.clientX - s.x, v = dx / Math.max(1, performance.now() - s.t);
    if (dx < 0 && cur < N - 1 && (drag && drag.p > .25 || v < -.45)) go(cur + 1); else if (dx > 0 && cur > 0 && (drag && drag.p < .75 || v > .45)) go(cur - 1);
    setDrag(null);
  };
  const angle = (i) => drag && drag.idx === i ? -180 * drag.p : i < cur ? -180 : 0;
  const rb = (m) => { const f = fb[m.id]; return f && f.count ? <span className="rate"><Stars v={f.avg} /><b>{f.avg}</b><span className="muted">({f.count})</span></span> : null; };
  const Face = ({ p, i }) => p.t === 'cover' ? <div className="bk-cover"><div className="bk-ring" /><small>{cfg.name || 'Our'}</small><h2>Menu</h2><p>{items.length} dishes · swipe the page to begin</p><span className="bk-hint"><ChevronLeft className="ico sm" />turn pages<ChevronRight className="ico sm" /></span></div>
    : p.t === 'end' ? <div className="bk-end"><h3>Ready to order?</h3><p className="sub">{count ? count + ' item' + (count > 1 ? 's' : '') + ' in your cart' : 'Add a few dishes and check out'}</p><button className="btn primary lg" onClick={onCart}><ShoppingBag className="ico" />View cart</button><button className="btn ghost" onClick={() => go(0)}>Back to the first page</button></div>
    : <div className="bk-dish" onClick={() => !dragged.current && open(p.m)}><div className="bk-photo"><Pic m={p.m} s="100%" r={14} />{p.m.offerPercent > 0 && <span className="offtag bk-off">{p.m.offerPercent}% off</span>}</div>
      <div className="bk-text"><h3><VegDot veg={p.m.veg} />{p.m.name}</h3><div className="dmeta">{p.m.category && <span>{p.m.category}</span>}{p.m.prepMinutes > 0 && <span><Timer className="ico sm" />{p.m.prepMinutes} min</span>}{rb(p.m)}</div>{p.m.description && <p className="bk-desc">{p.m.description}</p>}</div>
      <div className="bk-foot" onClick={e => e.stopPropagation()}><span className="price" style={{ fontSize: 22 }}>{p.m.offerPercent > 0 && <s>{money(p.m.price)}</s>}{money(eff(p.m))}</span><Stepper m={p.m} big /></div></div>;
  return <div className="bookwrap">
    <div className="book" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="bk-shadow" />
      {pages.map((p, i) => { const a = angle(i), prog = Math.abs(a) / 180, turning = drag && drag.idx === i; const z = i < cur || (turning && drag.p > .5) ? i : N - i + (turning ? N : 0);
        return <div key={i} className={'bk-page' + (turning ? ' drag' : '')} style={{ transform: `rotateY(${a}deg)`, zIndex: z, visibility: Math.abs(i - cur) > 2 && !(turning) ? 'hidden' : 'visible' }}>
          <div className="bk-front"><Face p={p} i={i} /><span className="bk-pn">{i > 0 && i < N - 1 ? i : ''}</span><i className="bk-shade" style={{ opacity: Math.sin(prog * Math.PI) * .45 }} /><i className="bk-spine" /></div>
          <div className="bk-back"><i className="bk-shade" style={{ opacity: Math.sin(prog * Math.PI) * .4 }} /></div></div>; })}
    </div>
    <div className="bk-nav"><button className="btn icon" disabled={cur === 0} onClick={() => go(cur - 1)} aria-label="Previous page"><ChevronLeft className="ico" /></button>
      <div className="bk-prog"><b>{cur === 0 ? 'Cover' : cur === N - 1 ? 'The end' : 'Page ' + cur + ' of ' + (N - 2)}</b><div className="bk-dots">{pages.map((_, i) => i % Math.ceil(N / 14) === 0 || i === cur ? <i key={i} className={i === cur ? 'on' : ''} onClick={() => go(i)} /> : null)}</div></div>
      <button className="btn icon" disabled={cur === N - 1} onClick={() => go(cur + 1)} aria-label="Next page"><ChevronRight className="ico" /></button></div></div>;
}
