import type { SlotSymbol } from '../../../shared/games';

// Forge Gems -symbolit: pajan esineitä ja jalokiviä, piirretty litteinä muotoina yhdellä valon suunnalla
// (valo ylävasemmalta). Tunnisteet (wild, scatter, seven…) ovat pelilogiikan nimiä, ulkoasu on oma.
// wild = alasin, scatter = kipinä, seven = taottu seiska, diamond = timantti, bell = hevosenkenkä,
// bar = kultaharkko, grape = ametisti, cherry = rubiini, lemon = sitriini.

const IRON = '#3a3531', IRON_DARK = '#24201d', IRON_LIGHT = '#7a7168', EMBER = '#ff4d2e', EMBER_DARK = '#b8321a', HOT = '#ffc29e';

const ring = (cx: number, cy: number, r: number, n: number, rot = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return [cx + Math.sin(a) * r, cy - Math.cos(a) * r] as const;
  });
const pts = (p: readonly (readonly [number, number])[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function star(cx: number, cy: number, outer: number, inner: number, n = 8) {
  const o = ring(cx, cy, outer, n), i = ring(cx, cy, inner, n, Math.PI / n);
  return pts(o.flatMap((p, k) => [p, i[k]]));
}

const Shadow = ({ w = 34 }: { w?: number }) => <ellipse cx="50" cy="90" rx={w} ry="4.5" fill="#1c1a18" opacity=".16" />;

export function SlotIcon({ s }: { s: SlotSymbol }) {
  switch (s) {
    case 'wild':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Wild">
          <Shadow w={36} />
          {/* alasin */}
          <path d="M6 32h62l26-7v11l-15 6v8H66l-6 8v12h12v12H28V70h12V58l-6-8H22C13 50 6 43 6 36Z" fill={IRON} />
          <path d="M6 32h62l26-7v4L69 36H7Z" fill={IRON_LIGHT} />
          <path d="M52 58h8v12h-8ZM56 70h16v12H56Z" fill={IRON_DARK} />
          <path d="M66 42h13v8H66Z" fill={IRON_DARK} />
          {/* hehkuva aihio alasimen päällä */}
          <rect x="26" y="21" width="34" height="11" rx="2" fill={EMBER} />
          <rect x="26" y="21" width="34" height="4" rx="2" fill={HOT} />
          <text x="40" y="47.5" textAnchor="middle" fontSize="14" fontWeight="900" fill="#efe7da" fontFamily="'Big Shoulders Display', Impact, sans-serif" letterSpacing=".5">WILD</text>
        </svg>
      );
    case 'scatter':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Scatter">
          <polygon points={star(50, 50, 46, 17)} fill={EMBER} stroke={EMBER_DARK} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points={star(50, 50, 28, 11)} fill={HOT} />
          <circle cx="50" cy="50" r="8" fill="#fff6ea" />
        </svg>
      );
    case 'seven':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="7">
          <path d="M26 20h58v15L56 90H36l28-55H26Z" fill="#1c1a18" opacity=".8" />
          <path d="M20 14h58v15L50 84H30l28-55H20Z" fill={EMBER} />
          <path d="M78 29 50 84h-6l28-55Z" fill={EMBER_DARK} />
          <path d="M22 17h53" stroke={HOT} strokeWidth="3" strokeLinecap="round" />
          <circle cx="26" cy="22" r="2.4" fill={EMBER_DARK} /><circle cx="70" cy="22" r="2.4" fill={EMBER_DARK} />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Diamond">
          <Shadow w={28} />
          <path d="M28 16h44l18 22H10Z" fill="#cdeaf3" />
          <path d="M38 16h24l8 22H30Z" fill="#ffffff" />
          <path d="M10 38h40v46Z" fill="#7fc4dd" />
          <path d="M50 38h40L50 84Z" fill="#3a87ad" />
          <path d="M30 38 50 84 70 38" fill="none" stroke="#1f4f66" strokeWidth="1.6" opacity=".6" />
          <path d="M28 16h44l18 22-40 46-40-46Z" fill="none" stroke="#1f4f66" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Horseshoe">
          <Shadow w={30} />
          <path d="M31 14C14 44 19 82 50 82s36-38 19-68" fill="none" stroke="#5a524b" strokeWidth="17" />
          <path d="M24 16C9 44 15 88 50 89" fill="none" stroke="#a49a8e" strokeWidth="3" strokeLinecap="round" />
          <path d="M38 16C26 42 30 72 50 72s24-30 12-56" fill="none" stroke={IRON_DARK} strokeWidth="3" />
          <path d="M23 12h16v6H23ZM61 12h16v6H61Z" fill={IRON} />
          {[[26, 34], [23, 52], [31, 70], [69, 70], [77, 52], [74, 34]].map(([x, y], i) => <rect key={i} x={x - 2} y={y - 3} width="4" height="6" rx="1" fill="#1c1a18" />)}
        </svg>
      );
    case 'bar':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Gold bar">
          <Shadow w={40} />
          <path d="M24 34h52l8 16H16Z" fill="#f7dc93" />
          <path d="M16 50h68l8 26H8Z" fill="#d6a23a" />
          <path d="M84 50l8 26H78l-6-26Z" fill="#a8771f" />
          <path d="M17 50h66" stroke="#fff3cc" strokeWidth="2" />
          <text x="46" y="70" textAnchor="middle" fontSize="16" fontWeight="900" fill="#7d5410" fontFamily="'Big Shoulders Display', Impact, sans-serif" letterSpacing="1">BAR</text>
        </svg>
      );
    case 'grape':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Amethyst">
          <Shadow w={32} />
          <g transform="rotate(-24 34 86)"><path d="M26 86V50l8-14 8 14v36Z" fill="#a46acb" /><path d="M34 36l8 14v36h-8Z" fill="#6b3392" /></g>
          <g transform="rotate(22 66 86)"><path d="M58 86V54l8-12 8 12v32Z" fill="#a46acb" /><path d="M66 42l8 12v32h-8Z" fill="#6b3392" /></g>
          <path d="M40 88V36l10-20 10 20v52Z" fill="#b980dc" />
          <path d="M50 16l10 20v52H50Z" fill="#7a3ea3" />
          <path d="M42 38l8-16" stroke="#ead6f7" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'cherry': {
      const o = ring(50, 50, 40, 8, Math.PI / 8), i = ring(50, 50, 20, 8, Math.PI / 8);
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Ruby">
          {o.map((p, k) => {
            const q = o[(k + 1) % 8];
            const dark = [2, 3, 4].includes(k);
            const mid = [1, 5].includes(k);
            return <polygon key={k} points={pts([p, q, i[(k + 1) % 8], i[k]])} fill={dark ? '#8c0b1f' : mid ? '#b3122a' : '#d9283f'} />;
          })}
          <polygon points={pts(i)} fill="#e8455a" />
          <polygon points={pts([i[7], i[0], [50, 50]])} fill="#ff9aa7" />
          <polygon points={pts(o)} fill="none" stroke="#5c0614" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
      );
    }
    case 'lemon':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Citrine">
          <path d="M30 18h40l12 12v40L70 82H30L18 70V30Z" fill="#d48f0c" />
          <path d="M30 18h40l12 12H18Z" fill="#f2c24a" />
          <path d="M18 30h12v40H18Z" fill="#e8ad2a" />
          <path d="M36 30h28l6 6v28l-6 6H36l-6-6V36Z" fill="#f0b830" />
          <path d="M41 38h18v24H41Z" fill="#fbe08a" />
          <path d="M43 40h7" stroke="#fffbe8" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 18h40l12 12v40L70 82H30L18 70V30Z" fill="none" stroke="#7a4f00" strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
      );
  }
}
