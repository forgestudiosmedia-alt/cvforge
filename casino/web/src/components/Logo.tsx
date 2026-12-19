/** Forge Casino -merkki: punaoranssi leimasin, johon on lyöty F. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="10" fill="#ff4d2e" />
      <rect y="56" width="64" height="8" rx="4" fill="#b8321a" />
      <path d="M19 12h28v10H31v7h14v10H31v14H19Z" fill="#1c0c06" />
      <path d="M19 12h28v3H19Z" fill="#ffc29e" opacity=".55" />
    </svg>
  );
}
