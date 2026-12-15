/** The Daylo mark: a sun resting on the horizon. Drawn in currentColor so it follows the theme. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" fill="none">
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <path d="M9 20a7 7 0 0 1 14 0" stroke="var(--brand-ink)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M7 23.5h18" stroke="var(--brand-ink)" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M16 8.5v2.5M8.6 11.6l1.7 1.7M23.4 11.6l-1.7 1.7"
        stroke="var(--brand-ink)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: 'var(--brand)' }}>
      <LogoMark />
      <span className="display" style={{ fontSize: 26, color: 'var(--ink)', lineHeight: 1 }}>
        Daylo
      </span>
    </span>
  );
}
