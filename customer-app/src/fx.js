import './fx.css';
/* Removed cart rows crumple into paper balls and get thrown into a bin. */
export function toss(rows) {
  if (!rows.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const bin = document.createElement('div');
  bin.className = 'fx-bin';
  bin.innerHTML = '<svg viewBox="0 0 48 56" aria-hidden="true"><g class="lid"><path d="M17 8V4h14v4M5 10h38"/></g><path d="M9 15l3 37h24l3-37M19 22v23M29 22v23"/></svg>';
  document.body.appendChild(bin);
  const jobs = rows.map((row, i) => new Promise((done) => {
    const r = row.getBoundingClientRect(), pic = row.querySelector('.row > :first-child');
    setTimeout(() => {
      const ball = document.createElement('div');
      ball.className = 'fx-ball';
      if (pic) ball.appendChild(pic.cloneNode(true));
      const x = r.left + 44, y = Math.min(r.top + 44, innerHeight - 180);
      ball.style.left = x - 30 + 'px'; ball.style.top = y - 30 + 'px';
      document.body.appendChild(ball);
      row.style.pointerEvents = 'none';
      row.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.9) rotate(-2deg)', opacity: .6, offset: .4 }, { transform: 'translateX(40px) scale(.6) rotate(5deg)', opacity: 0 }], { duration: 300, fill: 'forwards' });
      const b = bin.getBoundingClientRect(), dx = b.left + b.width / 2 - x, dy = b.top + 14 - y;
      ball.animate([
        { transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(1) rotate(90deg)', opacity: 1, offset: .2 },
        { transform: `translate(${dx * .5}px,${Math.min(0, dy) - 90}px) scale(.85) rotate(360deg)`, offset: .6 },
        { transform: `translate(${dx}px,${dy}px) scale(.35) rotate(700deg)` },
      ], { duration: 720, easing: 'cubic-bezier(.45,.1,.55,1)', fill: 'forwards' }).onfinish = () => {
        ball.remove();
        bin.querySelector('svg').animate([{ transform: 'none' }, { transform: 'rotate(-10deg) scale(1.15)' }, { transform: 'rotate(8deg)' }, { transform: 'none' }], 260);
        row.animate([{ height: r.height + 'px' }, { height: 0, paddingTop: 0, paddingBottom: 0, marginBottom: '-12px', borderWidth: 0 }], { duration: 220, easing: 'ease', fill: 'forwards' }).onfinish = done;
        row.style.overflow = 'hidden';
      };
    }, i * 110);
  }));
  return Promise.all(jobs).then(() => { setTimeout(() => { bin.classList.add('out'); setTimeout(() => bin.remove(), 300); }, 250); });
}

/* The printed ticket tears off at the top, then travels onto the next page. */
let tearing = false;
export function tearOff(next) {
  const ticket = document.querySelector('.kot .ticket');
  if (tearing) return;
  if (!ticket || matchMedia('(prefers-reduced-motion: reduce)').matches) { next(); return; }
  tearing = true;
  window.scrollTo({ top: 0 });
  const r = ticket.getBoundingClientRect(), fly = ticket.cloneNode(true);
  fly.classList.add('torn');
  Object.assign(fly.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  fly.querySelectorAll('*').forEach(n => { n.style.animation = 'none'; });
  document.body.appendChild(fly);
  ticket.classList.add('stub'); // a ragged strip stays in the printer
  rip(); navigator.vibrate?.([25, 30, 45]);
  // rips from left to right, hanging from the right corner, then comes free
  fly.animate([
    { transform: 'none', transformOrigin: '100% 0' },
    { transform: 'rotate(-7deg) translateY(4px)', transformOrigin: '100% 0', offset: .45 },
    { transform: 'rotate(-5deg) translateY(6px)', transformOrigin: '100% 0', offset: .6 },
    { transform: 'translateY(34px) rotate(2deg)', transformOrigin: '100% 0' },
  ], { duration: 620, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
    next(); // the page changes underneath while the paper is in the air
    const lift = innerHeight * .12 - r.top;
    fly.animate([
      { transform: 'translateY(34px) rotate(2deg)', opacity: 1 },
      { transform: `translateY(${lift}px) rotate(-4deg) scale(.92)`, opacity: 1, offset: .35 },
      { transform: `translateY(${lift + 20}px) rotate(3deg) scale(.88)`, opacity: 1, offset: .65 },
      { transform: `translateY(${innerHeight - r.top}px) rotate(-6deg) scale(.5)`, opacity: 0 },
    ], { duration: 1000, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' }).onfinish = () => { fly.remove(); tearing = false; };
  };
}
function rip() { // short crackle of tearing paper
  if (localStorage.getItem('dq_mute') === '1') return;
  try {
    const ac = new AudioContext(), buf = ac.createBuffer(1, ac.sampleRate * .35, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .3 ? 1 : .15) * (1 - i / d.length);
    const src = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
    hp.type = 'highpass'; hp.frequency.value = 1500; g.gain.value = .18;
    src.buffer = buf; src.connect(hp).connect(g).connect(ac.destination); src.onended = () => ac.close(); src.start();
  } catch {}
}
