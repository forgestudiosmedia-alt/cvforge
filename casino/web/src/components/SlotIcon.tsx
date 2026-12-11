import type { SlotSymbol } from '../../../shared/games';

// Kolikkopelin symbolit vektorigrafiikkana (skaalautuu terävänä kaikilla näytöillä).
export function SlotIcon({ s }: { s: SlotSymbol }) {
  const id = `g-${s}`;
  switch (s) {
    case 'wild':
      return (
        <svg viewBox="0 0 100 100">
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3b0" /><stop offset="1" stopColor="#f5a623" /></linearGradient></defs>
          <path d="M14 70 20 32l18 18 12-26 12 26 18-18 6 38Z" fill={`url(#${id})`} stroke="#8a5300" strokeWidth="3" strokeLinejoin="round" />
          <rect x="14" y="70" width="72" height="12" rx="4" fill={`url(#${id})`} stroke="#8a5300" strokeWidth="3" />
          <circle cx="50" cy="56" r="6" fill="#ff4d6d" /><circle cx="30" cy="62" r="4" fill="#5ef2c2" /><circle cx="70" cy="62" r="4" fill="#5ef2c2" />
          <text x="50" y="97" textAnchor="middle" fontSize="14" fontWeight="900" fill="#ffe08a" fontFamily="system-ui">WILD</text>
        </svg>
      );
    case 'scatter':
      return (
        <svg viewBox="0 0 100 100">
          <defs><radialGradient id={id}><stop offset="0" stopColor="#ffffff" /><stop offset=".45" stopColor="#7cf7d4" /><stop offset="1" stopColor="#7c6cff" /></radialGradient></defs>
          <path d="M50 6 61 37l33 2-26 20 9 32-27-19-27 19 9-32L6 39l33-2Z" fill={`url(#${id})`} stroke="#2d1f9e" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      );
    case 'seven':
      return (
        <svg viewBox="0 0 100 100">
          <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff8a9b" /><stop offset="1" stopColor="#d7193a" /></linearGradient></defs>
          <path d="M20 14h62v14L50 90H32l30-58H20Z" fill={`url(#${id})`} stroke="#6b0016" strokeWidth="4" strokeLinejoin="round" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 100 100">
          <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9fbff" /><stop offset="1" stopColor="#29a9ff" /></linearGradient></defs>
          <path d="M28 16h44l18 22-40 48-40-48Z" fill={`url(#${id})`} stroke="#0a4f8a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M10 38h80M28 16l22 70 22-70M38 38l12-22 12 22" fill="none" stroke="#0a4f8a" strokeWidth="2" opacity=".55" />
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 100 100">
          <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0a8" /><stop offset="1" stopColor="#e0a100" /></linearGradient></defs>
          <path d="M50 12c-18 0-26 14-26 32 0 14-8 20-12 26h76c-4-6-12-12-12-26 0-18-8-32-26-32Z" fill={`url(#${id})`} stroke="#7a5200" strokeWidth="3" />
          <circle cx="50" cy="80" r="9" fill="#e0a100" stroke="#7a5200" strokeWidth="3" />
          <circle cx="50" cy="10" r="5" fill="#e0a100" stroke="#7a5200" strokeWidth="3" />
        </svg>
      );
    case 'bar':
      return (
        <svg viewBox="0 0 100 100">
          <rect x="8" y="30" width="84" height="40" rx="8" fill="#1d1d2b" stroke="#ffd36e" strokeWidth="4" />
          <text x="50" y="62" textAnchor="middle" fontSize="30" fontWeight="900" fill="#ffd36e" fontFamily="system-ui" letterSpacing="2">BAR</text>
        </svg>
      );
    case 'grape':
      return (
        <svg viewBox="0 0 100 100">
          <defs><radialGradient id={id} cx=".35" cy=".35"><stop offset="0" stopColor="#e3b8ff" /><stop offset="1" stopColor="#7a2fd1" /></radialGradient></defs>
          <path d="M50 22c4-8 12-12 20-10" stroke="#3a8f3a" strokeWidth="5" fill="none" strokeLinecap="round" />
          {[[38, 34], [62, 34], [50, 34], [32, 50], [50, 50], [68, 50], [40, 66], [60, 66], [50, 82]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="11" fill={`url(#${id})`} stroke="#4a1590" strokeWidth="2" />
          ))}
        </svg>
      );
    case 'cherry':
      return (
        <svg viewBox="0 0 100 100">
          <defs><radialGradient id={id} cx=".35" cy=".35"><stop offset="0" stopColor="#ff9aa8" /><stop offset="1" stopColor="#c4102f" /></radialGradient></defs>
          <path d="M34 64C40 40 52 22 70 12M66 66C64 46 66 28 70 12" stroke="#3a8f3a" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="32" cy="70" r="17" fill={`url(#${id})`} stroke="#6b0016" strokeWidth="3" />
          <circle cx="66" cy="72" r="17" fill={`url(#${id})`} stroke="#6b0016" strokeWidth="3" />
        </svg>
      );
    case 'lemon':
      return (
        <svg viewBox="0 0 100 100">
          <defs><radialGradient id={id} cx=".35" cy=".35"><stop offset="0" stopColor="#fffbc2" /><stop offset="1" stopColor="#f2c500" /></radialGradient></defs>
          <ellipse cx="50" cy="52" rx="38" ry="28" fill={`url(#${id})`} stroke="#8a6d00" strokeWidth="3" transform="rotate(-20 50 52)" />
          <path d="M14 66l-6 4M86 38l6-4" stroke="#8a6d00" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
  }
}
