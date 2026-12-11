export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5ef2c2" /><stop offset=".55" stopColor="#7c6cff" /><stop offset="1" stopColor="#ff7ad9" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#111842" />
      <path d="M32 10 52 52H42l-4-9H26l-4 9H12Zm0 16-4 9h8Z" fill="url(#lg)" />
    </svg>
  );
}
