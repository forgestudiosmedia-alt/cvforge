/**
 * Etusivun kuvitus tasaisina geometrisina muotoina kuin seripainojulisteessa: keltainen aurinko,
 * korallinen puolikiekko, valkoinen noppa, viuhkaksi levitetyt kortit ja pyörivä kipinätähti.
 * Liukuvärejä ei ole; jokaisella muodolla on musteenmusta ääriviiva.
 */
const INK = '#14151c', SUN = '#ffc83a', CORAL = '#ff5b4d', PAPER = '#ffffff', COBALT = '#182c9e';

function star(cx: number, cy: number, r1: number, r2: number, n: number) {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (i * Math.PI) / n - Math.PI / 2, r = i % 2 ? r2 : r1;
    return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
}

export function HeroArt() {
  const pip = (x: number, y: number) => <circle cx={x} cy={y} r="9" fill={INK} />;
  return (
    <svg viewBox="0 0 640 470" role="img" aria-label="Poster-style shapes: a sun, a white die, fanned playing cards and a spark">
      {/* aurinko ja sen varjokehä */}
      <circle cx="372" cy="196" r="168" fill={COBALT} />
      <circle cx="360" cy="184" r="168" fill={SUN} stroke={INK} strokeWidth="4" />
      {/* korallinen puolikiekko maata vasten */}
      <path d="M96 450a170 170 0 0 1 340 0Z" fill={CORAL} stroke={INK} strokeWidth="4" />
      <path d="M156 450a110 110 0 0 1 220 0" fill="none" stroke={INK} strokeWidth="4" />
      <path d="M216 450a50 50 0 0 1 100 0" fill="none" stroke={INK} strokeWidth="4" />
      <line x1="40" y1="450" x2="600" y2="450" stroke={INK} strokeWidth="4" strokeLinecap="round" />

      {/* kortit viuhkana */}
      <g transform="translate(470 330)">
        <g transform="rotate(-16)">
          <rect x="-60" y="-84" width="120" height="168" rx="12" fill={PAPER} stroke={INK} strokeWidth="4" />
          <path d="M0-30l26 30-26 30-26-30Z" fill="#d2322a" stroke={INK} strokeWidth="3" />
          <text x="-44" y="-50" fontSize="30" fontWeight="700" fill="#d2322a" fontFamily="'Familjen Grotesk', Arial, sans-serif">K</text>
        </g>
        <g transform="rotate(10) translate(34 -6)">
          <rect x="-60" y="-84" width="120" height="168" rx="12" fill={PAPER} stroke={INK} strokeWidth="4" />
          <path d="M0-34c-18 18-30 26-30 40 0 10 8 17 17 17 5 0 9-2 11-6-1 8-4 13-9 17h22c-5-4-8-9-9-17 2 4 6 6 11 6 9 0 17-7 17-17 0-14-12-22-30-40Z" fill={INK} />
          <text x="-44" y="-50" fontSize="30" fontWeight="700" fill={INK} fontFamily="'Familjen Grotesk', Arial, sans-serif">A</text>
        </g>
      </g>

      {/* noppa kelluu auringon edessä */}
      <g className="bob">
        <g transform="translate(300 214) rotate(-12)">
          <rect x="-72" y="-72" width="144" height="144" rx="24" fill={COBALT} transform="translate(10 10)" />
          <rect x="-72" y="-72" width="144" height="144" rx="24" fill={PAPER} stroke={INK} strokeWidth="4" />
          {pip(-36, -36)}{pip(36, -36)}{pip(0, 0)}{pip(-36, 36)}{pip(36, 36)}
        </g>
      </g>

      {/* kipinätähti ja pienet pisteet */}
      <polygon className="spin-slow" points={star(150, 104, 46, 16, 8)} fill={PAPER} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="560" cy="84" r="16" fill={CORAL} stroke={INK} strokeWidth="4" />
      <circle cx="84" cy="270" r="10" fill={PAPER} stroke={INK} strokeWidth="4" />
      <circle cx="590" cy="186" r="7" fill={PAPER} />
    </svg>
  );
}
