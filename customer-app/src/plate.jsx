import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ShoppingBag, Minus, Plus, Check } from 'lucide-react';
import { money } from './api';
import { eff, emoji } from './session';
import { toast } from './ui';
import './plate.css';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDrink = (m) => /drink|beverage|juice|shake|lassi|soda|coffee|\btea\b/i.test(m.category || '');
const Food = ({ m }) => m.imageUrl ? <img src={m.imageUrl} alt="" draggable="false" /> : <span className="pl-emo">{emoji(m.name)}</span>;

/** Counts smoothly to the new price. */
function useRoll(value) {
  const [n, setN] = useState(value), from = useRef(value);
  useEffect(() => {
    if (still()) { setN(value); from.current = value; return; }
    const a = from.current, t0 = performance.now(); let id;
    const step = (t) => { const p = Math.min(1, (t - t0) / 350), v = Math.round(a + (value - a) * p); from.current = v; setN(v); if (p < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [value]);
  return n;
}

export default function PlateView({ item, menu, qty, setQty, count, brand, onSwitch, onBack, onBag, onCommit, onDone, children }) {
  const [extras, setExtras] = useState({}), [tab, setTab] = useState(''), [phase, setPhase] = useState(''), [dir, setDir] = useState(1);
  const before = useRef(0), target = useRef(), plate = useRef(), bag = useRef(), pack = useRef(), timers = useRef([]), swipe = useRef(null);
  useEffect(() => { window.scrollTo(0, 0); return () => timers.current.forEach(clearTimeout); }, []);

  const sibs = menu.filter(m => m.category === item.category && (m.available || m.id === item.id));
  const at = sibs.findIndex(m => m.id === item.id), prev = sibs[at - 1], next = sibs[at + 1];
  const pool = menu.filter(m => m.available && m.category !== item.category);
  const tabs = [...new Set(pool.map(m => m.category))];
  const curTab = tabs.includes(tab) ? tab : tabs[0];
  const added = menu.filter(m => extras[m.id] && m.id !== item.id);
  const addedCount = added.reduce((s, m) => s + extras[m.id], 0);
  const total = eff(item) * qty + added.reduce((s, m) => s + eff(m) * extras[m.id], 0);
  const shownTotal = useRoll(total);
  const onPlate = added.filter(m => !isDrink(m)).slice(-3), drinks = added.filter(isDrink).slice(-2);

  const all = [{ key: item.id, m: item, n: qty }, ...added.map(m => ({ key: m.id, m, n: extras[m.id] }))];
  const packed = all.length > 6 ? [...all.slice(0, 5), { key: 'more', more: all.length - 5 }] : all; // box holds 6 tiles

  const change = (m) => { if (!m || phase || m.id === item.id) return; setDir(sibs.indexOf(m) > at ? 1 : -1); onSwitch(m); };
  const down = (e) => { swipe.current = e.clientX; };
  const up = (e) => { if (swipe.current == null) return; const dx = e.clientX - swipe.current; swipe.current = null; if (Math.abs(dx) > 45) change(dx < 0 ? next : prev); };

  const addExtra = (m, el) => {
    if (phase) return;
    const bump = () => setExtras(x => ({ ...x, [m.id]: (x[m.id] || 0) + 1 }));
    if (still()) { bump(); return; }
    const a = el.getBoundingClientRect(), b = plate.current.getBoundingClientRect(), d = document.createElement('div');
    d.className = 'pl-flyer';
    if (m.imageUrl) { const i = new Image(); i.src = m.imageUrl; d.appendChild(i); } else d.textContent = emoji(m.name);
    d.style.left = a.left + a.width / 2 - 28 + 'px'; d.style.top = a.top + a.height / 2 - 28 + 'px'; document.body.appendChild(d);
    const dx = b.left + b.width * (isDrink(m) ? .9 : .3) - (a.left + a.width / 2), dy = b.top + b.height * .5 - (a.top + a.height / 2);
    d.animate([{ transform: 'none' }, { transform: `translate(${dx * .5}px,${dy * .5 - 70}px) scale(1.25) rotate(-12deg)`, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(1.1)` }], { duration: 520, easing: 'cubic-bezier(.45,.05,.4,1)' })
      .onfinish = () => { d.remove(); bump(); };
  };
  const removeExtra = (id) => setExtras(x => { const y = { ...x }; if (--y[id] <= 0) delete y[id]; return y; });

  const later = (f, ms) => timers.current.push(setTimeout(f, ms));
  const submit = () => {
    if (phase || !item.available) return;
    before.current = count;
    onCommit(Object.fromEntries(added.map(m => [m.id, extras[m.id]])));
    if (still()) { onDone(); return; }
    setPhase('open');
    later(() => setPhase('shut'), 850);
    later(() => {
      setPhase('send');
      const el = pack.current, to = target.current; if (!el || !to) return;
      const a = el.getBoundingClientRect(), b = to.getBoundingClientRect(), dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
      el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .2}px,-30px) scale(.8)`, opacity: 1, offset: .3 }, { transform: `translate(${dx}px,${dy}px) scale(.08)`, opacity: .3 }], { duration: 640, easing: 'cubic-bezier(.55,0,.35,1)', fill: 'forwards' });
    }, 1410);
    later(() => setPhase('landed'), 2050);
    const n = added.reduce((s, m) => s + extras[m.id], 0);
    later(() => { onDone(); toast(item.name + (n ? ` + ${n} extra${n > 1 ? 's' : ''}` : '') + ' added to cart'); }, 2430);
  };

  const shownCount = phase && phase !== 'landed' ? before.current : count; // badge changes when the box lands
  return <div className="pl">
    <div className="pl-head">
      <button className="pl-round" onClick={onBack} aria-label="Back to menu" disabled={!!phase}><ChevronLeft className="ico" /></button>
      <b>{item.name}</b>
      <button ref={bag} className="pl-round" onClick={onBag} aria-label="Open cart" disabled={!!phase}><ShoppingBag className="ico" />{shownCount > 0 && <i key={shownCount}>{shownCount}</i>}</button>
    </div>

    <div className="pl-stage" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { swipe.current = null; }}>
      {prev && <button className="pl-side l" onClick={() => change(prev)} aria-label={'Show ' + prev.name}><Food m={prev} /></button>}
      {next && <button className="pl-side r" onClick={() => change(next)} aria-label={'Show ' + next.name}><Food m={next} /></button>}
      <div key={item.id} className="pl-plate" ref={plate} style={{ '--dir': dir }}>
        <div className={'pl-main' + (onPlate.length ? ' shift' : '')}><Food m={item} /></div>
        {onPlate.map((m, i) => <div key={m.id} className={'pl-extra s' + i}><Food m={m} /></div>)}
        {drinks.map((m, i) => <div key={m.id} className={'pl-drink d' + i}><Food m={m} /></div>)}
      </div>
    </div>

    <div className="pl-price" aria-live="polite">{money(shownTotal)}</div>
    <p className="pl-desc">{item.description || item.category}</p>

    {sibs.length > 1 && <div className="pl-picks">{sibs.map(m => <button key={m.id} className={m.id === item.id ? 'on' : ''} ref={m.id === item.id ? (el) => el && el.parentNode.scrollTo({ left: el.offsetLeft - el.parentNode.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' }) : null} onClick={() => change(m)}><span><Food m={m} /></span><small>{m.name}</small></button>)}</div>}

    {tabs.length > 0 && <div className="pl-addons">
      <div className="pl-tabs">{tabs.map(t => <button key={t} className={t === curTab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}<em>{addedCount ? addedCount + ' added' : 'Tap to add'}</em></div>
      <div key={curTab} className="pl-row">{pool.filter(m => m.category === curTab).map((m, i) => <div key={m.id} className={'pl-chip' + (extras[m.id] ? ' on' : '')} style={{ '--i': Math.min(i, 8) }}>
        <button onClick={(e) => addExtra(m, e.currentTarget)} aria-label={'Add ' + m.name}><span><Food m={m} /></span><small>{m.name}</small><small className="p">{money(eff(m))}</small></button>
        {extras[m.id] > 0 && <><b key={extras[m.id]}>{extras[m.id]}</b><button className="rm" onClick={() => removeExtra(m.id)} aria-label={'Remove one ' + m.name}><Minus className="ico sm" /></button></>}
      </div>)}</div>
    </div>}

    <div className="pl-more">{children}</div>

    <div className="pl-foot">
      <span className="qty lg"><button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity" disabled={!!phase}><Minus className="ico sm" /></button><b>{qty}</b><button onClick={() => setQty(qty + 1)} aria-label="Increase quantity" disabled={!!phase}><Plus className="ico sm" /></button></span>
      <button className="btn primary xl grow" disabled={!item.available || !!phase} onClick={submit}>{item.available ? <>Add to cart <span>{money(total)}</span></> : 'Unavailable'}</button>
    </div>

    {phase && <div className={'pl-packing is-' + phase} role="status">
      <span ref={target} className="pl-round pl-target"><ShoppingBag className="ico" />{shownCount > 0 && <i key={shownCount}>{shownCount}</i>}</span>
      <div className="pl-pack" ref={pack}><div className="pl-box"><div className={'pl-inside n' + packed.length}>{packed.map((t, i) => <span key={t.key} style={{ '--i': i }}>{t.m ? <Food m={t.m} /> : <em>+{t.more}</em>}{t.n > 1 && <b>×{t.n}</b>}</span>)}</div><div className="pl-lid"><span>{brand || 'DineQbit'}</span></div></div></div>
      <p>{phase === 'landed' ? <><Check className="ico sm" />Added to cart</> : 'Packing your order'}</p>
    </div>}
  </div>;
}
