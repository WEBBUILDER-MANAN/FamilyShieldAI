export function ShieldMark({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="fs-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2B50C8" />
          <stop offset="1" stopColor="#00288E" />
        </linearGradient>
      </defs>
      <path d="M32 4 55 12.5v17.2C55 45.6 45.3 56.6 32 61 18.7 56.6 9 45.6 9 29.7V12.5z" fill="url(#fs-g)" />
      <path d="M32 4 55 12.5v17.2C55 45.6 45.3 56.6 32 61z" fill="#fff" opacity=".07" />
      <circle cx="25" cy="27" r="4.2" fill="#fff" />
      <circle cx="39" cy="27" r="4.2" fill="#fff" />
      <path d="M17.5 42c1.6-5.2 4.3-8 7.5-8s5.9 2.8 7.5 8M31.5 42c1.6-5.2 4.3-8 7.5-8s5.9 2.8 7.5 8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="m26 47.5 4.2 4 8-8" fill="none" stroke="#5EEAD4" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="font-bold tracking-[-0.02em] text-primary">FamilyShield</span>{" "}
      <span className="font-semibold text-teal">AI</span>
    </span>
  );
}
