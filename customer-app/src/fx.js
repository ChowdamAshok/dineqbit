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
