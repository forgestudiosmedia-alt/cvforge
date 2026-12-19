/**
 * Etusivun kuvitus: pajan alasin, jolla taotaan hehkuvaa noppaa. Takana ahjon hehku,
 * edessä pelimerkkipino, pelikortti ja vasara. Valo tulee ylävasemmalta; kipinät tuikkivat hiljaa.
 */
const SPARKS: [number, number, number, number][] = [
  [300, 70, 286, 36], [318, 72, 340, 40], [334, 82, 372, 60], [270, 82, 236, 58], [352, 98, 396, 88],
  [252, 98, 212, 90], [308, 62, 312, 24], [288, 64, 262, 30], [326, 66, 360, 22], [262, 74, 226, 40],
  [344, 86, 410, 50], [256, 88, 196, 64],
];

export function HeroArt() {
  return (
    <svg viewBox="0 0 640 470" role="img" aria-label="Anvil with a glowing die being forged, chips and a playing card beside it">
      {/* ahjon hehku: kolme kerrosta, kaukaisin vaalein */}
      <circle cx="320" cy="214" r="200" fill="#ff6446" />
      <circle cx="320" cy="214" r="144" fill="#ff7c5c" />
      <circle cx="320" cy="214" r="90" fill="#ff9a7a" />
      {/* lattian varjo */}
      <ellipse cx="330" cy="436" rx="300" ry="22" fill="#e2401f" />

      {/* kanto */}
      <ellipse cx="325" cy="430" rx="150" ry="14" fill="#a82c16" />
      <path d="M200 352h250v72c0 8-56 14-125 14s-125-6-125-14Z" fill="#5b3422" />
      <path d="M380 352h70v72c0 6-30 11-70 13Z" fill="#43261a" />
      <ellipse cx="325" cy="352" rx="125" ry="12" fill="#7c4b33" />
      <path d="M228 372v44M262 368v52M300 370v50" stroke="#4a2a1b" strokeWidth="2" />

      {/* alasin */}
      <ellipse cx="325" cy="351" rx="118" ry="8" fill="#3a2016" />
      <path d="M140 192h292l124-32v42l-76 30v30h-60l-28 30v28h48v32H210v-32h48v-28l-28-30h-30c-34 0-60-22-60-46Z" fill="#2a2521" />
      <path d="M146 178h286l124-32v14L436 192H140Z" fill="#6f665d" />
      <path d="M146 178h286l124-32" fill="none" stroke="#a79d90" strokeWidth="3" strokeLinecap="round" />
      <path d="M352 292h40v28h-40ZM384 320h56v32h-56ZM420 232h60v30h-60Z" fill="#1a1714" />
      <path d="M150 196c0 22 22 40 50 42" fill="none" stroke="#4a443e" strokeWidth="3" />

      {/* hehkuva noppa alasimen päällä */}
      <ellipse cx="300" cy="186" rx="58" ry="9" fill="#1a1714" opacity=".35" />
      <path d="M300 84l50 26-50 26-50-26Z" fill="#fff4e4" />
      <path d="M250 110l50 26v52l-50-26Z" fill="#ffcfa6" />
      <path d="M300 136l50-26v52l-50 26Z" fill="#ff9466" />
      <ellipse cx="300" cy="110" rx="8" ry="4.5" fill="#b8321a" />
      <ellipse cx="264" cy="128" rx="4.5" ry="6" transform="rotate(-28 264 128)" fill="#c2401f" />
      <ellipse cx="286" cy="164" rx="4.5" ry="6" transform="rotate(-28 286 164)" fill="#c2401f" />
      <ellipse cx="314" cy="160" rx="4.5" ry="6" transform="rotate(28 314 160)" fill="#9a2c12" />
      <ellipse cx="325" cy="148" rx="4.5" ry="6" transform="rotate(28 325 148)" fill="#9a2c12" />
      <ellipse cx="336" cy="136" rx="4.5" ry="6" transform="rotate(28 336 136)" fill="#9a2c12" />
      <g strokeLinecap="round" strokeWidth="3.2">
        {SPARKS.map(([x1, y1, x2, y2], i) => (
          <line key={i} className="spark" x1={x1} y1={y1} x2={x2} y2={y2} stroke={i % 3 === 0 ? '#fff4e4' : '#ffd8b8'} />
        ))}
      </g>

      {/* vasara nojaa kantoon */}
      <path d="M520 406 584 258" stroke="#6b4630" strokeWidth="13" strokeLinecap="round" />
      <path d="M515 400 578 254" stroke="#93644a" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(590 240) rotate(23)">
        <rect x="-38" y="-16" width="76" height="32" rx="3" fill="#3f3a35" />
        <rect x="-38" y="-16" width="76" height="8" rx="3" fill="#8a8177" />
        <rect x="18" y="-16" width="20" height="32" fill="#2a2521" />
      </g>

      {/* pelikortti */}
      <g transform="translate(150 318) rotate(-14)">
        <rect x="-38" y="-52" width="76" height="104" rx="7" fill="#1a1714" opacity=".25" transform="translate(6 6)" />
        <rect x="-38" y="-52" width="76" height="104" rx="7" fill="#f6f1e8" />
        <text x="-28" y="-26" fontSize="26" fontWeight="900" fill="#1c1a18" fontFamily="'Big Shoulders Display', Impact, sans-serif">A</text>
        <path d="M0-14c-14 14-22 20-22 30 0 8 6 13 13 13 4 0 7-2 9-5-1 6-3 10-7 13h14c-4-3-6-7-7-13 2 3 5 5 9 5 7 0 13-5 13-13 0-10-8-16-22-30Z" fill="#1c1a18" />
      </g>

      {/* pelimerkkipino */}
      {[0, 1, 2, 3].map((i) => {
        const y = 414 - i * 13;
        return (
          <g key={i}>
            <path d={`M70 ${y}v10c0 7 22 13 50 13s50-6 50-13v-10Z`} fill={i % 2 ? '#1c0c06' : '#e3d9c9'} />
            <path d={`M84 ${y + 4}v8M106 ${y + 6}v8M134 ${y + 6}v8M156 ${y + 4}v8`} stroke={i % 2 ? '#efe7da' : '#ff4d2e'} strokeWidth="5" />
          </g>
        );
      })}
      <ellipse cx="120" cy="375" rx="50" ry="13" fill="#efe7da" />
      <ellipse cx="120" cy="375" rx="34" ry="8" fill="none" stroke="#ff4d2e" strokeWidth="4" strokeDasharray="9 7" />
    </svg>
  );
}
