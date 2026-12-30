import './juice.css';
/* Sounds and celebrations shared by all games. */
let ac;
export const muted = () => localStorage.getItem('dq_mute') === '1';
export function beep(...notes) {
  if (muted()) return;
  try {
    ac = ac || new AudioContext(); ac.resume();
    notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .09; o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .17); });
  } catch {}
}
export function celebrate(title, sub = '', icon = '🏆') {
  document.querySelector('.jc')?.remove();
  beep(523, 659, 784, 1047, 784, 1047); navigator.vibrate?.([60, 40, 120]);
  const el = document.createElement('div'); el.className = 'jc'; el.setAttribute('role', 'status');
  const card = document.createElement('div'); card.className = 'jc-card';
  for (const [tag, text] of [['span', icon], ['b', title], ['small', sub], ['em', 'Tap to continue']]) { const n = document.createElement(tag); n.textContent = text; card.appendChild(n); }
  el.appendChild(card);
  const colors = ['#e5383b', '#2ba84a', '#f4c20d', '#1e96f0', '#b05cff'];
  for (let i = 0; i < 90; i++) { const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 280;
    p.style.cssText = `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--r:${Math.random() * 900}deg;--d:${(i % 3) * .45 + Math.random() * .2}s;background:${colors[i % 5]}`; el.appendChild(p); }
  el.onclick = () => el.remove(); document.body.appendChild(el); setTimeout(() => el.remove(), 4500);
}
