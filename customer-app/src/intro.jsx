import './intro.css';

// positions are in the logo artwork's own coordinates
const PIXELS = [[519, 319, 27, 23], [554, 285, 28, 26], [592, 307, 37, 35], [561, 337, 20, 19], [540, 367, 29, 27], [584, 364, 30, 28], [626, 349, 26, 23], [567, 404, 19, 19]];
const LETTERS = [[406, 124], [530, 38], [570, 98], [668, 103], [773, 190], [955, 103], [1058, 38], [1096, 66]];
const Art = ({ src }) => <image href={src} x="395" y="175" width="775" height="555" />;
const Part = ({ x, y, w, h, ...p }) => <g {...p}><svg x={x} y={y} width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`}><Art src="/intro-parts.png" /></svg></g>;

/** Opening animation built from the real logo: pixels fly off the D, food lands on the plate, the cloche closes. */
export default function Intro({ name, table, done }) {
  return <div className={'welcome di' + (done ? ' out' : '')} role="status" aria-label={'Welcome to ' + (name || 'DineQbit')}>
    <svg viewBox="395 175 775 555" className="di-art" aria-hidden="true">
      <g className="di-base"><Art src="/intro-base.png" /></g>
      {PIXELS.map(([x, y, w, h], i) => <Part key={i} x={x} y={y} w={w} h={h} className="di-px" style={{ '--i': i, '--x': 660 - x + 'px', '--y': 365 - y + 'px' }} />)}
      <Part x={715} y={427} w={198} h={33} className="di-plate" />
      <g className="di-food">
        <ellipse cx="815" cy="405" rx="62" ry="17" fill="#f2b134" /><path d="M760 406q20-34 55-34t57 34z" fill="#f7c948" />
        <ellipse cx="795" cy="387" rx="23" ry="14" fill="#a4461a" transform="rotate(-18 795 387)" /><ellipse cx="837" cy="392" rx="19" ry="12" fill="#b95a22" transform="rotate(20 837 392)" />
        <circle cx="820" cy="376" r="7" fill="#e03131" /><path d="M772 398q10-14 22-4M838 378q12-8 18 5" stroke="#2f9e44" strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
      <Part x={689} y={318} w={256} h={103} className="di-lid" />
      <Part x={718} y={205} w={114} h={113} className="di-steam" />
      {LETTERS.map(([x, w], i) => <Part key={'l' + i} x={x} y={558} w={w} h={162} className="di-letter" style={{ '--i': i }} />)}
    </svg>
    <p className="di-sub">{name ? 'Welcome to ' + name : 'Dine smart'}{table ? ' · Table ' + table : ''}</p>
    <div className="di-bar"><i /></div>
  </div>;
}
