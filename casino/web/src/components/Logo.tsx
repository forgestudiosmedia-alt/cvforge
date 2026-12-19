/** Forge Casino -merkki: kobolttinen ympyrä, valkoinen F ja keltainen piste kuin julisteen leima. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="30" fill="#2340d8" stroke="#14151c" strokeWidth="3" />
      <path d="M21 15h24v9H31v6h12v9H31v11H21Z" fill="#fff" />
      <circle cx="44" cy="45" r="6" fill="#ffc83a" stroke="#14151c" strokeWidth="2.5" />
    </svg>
  );
}
