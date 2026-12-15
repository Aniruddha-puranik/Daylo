import styles from './Spots.module.css';

/**
 * Small spot illustrations for empty states. They use theme colours, so they sit naturally in light and dark mode,
 * and each has one quiet motion.
 */

type SpotProps = { size?: number };

const ink = 'var(--brand)';
const soft = 'var(--brand-soft)';

export function TeaSpot({ size = 132 }: SpotProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={styles.spot}>
      <circle cx="60" cy="64" r="50" fill={soft} />
      <g className={styles.steam} fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" opacity="0.55">
        <path d="M48 44c-4-6 4-9 0-16" />
        <path d="M60 40c-4-6 4-9 0-16" style={{ animationDelay: '0.8s' }} />
        <path d="M72 44c-4-6 4-9 0-16" style={{ animationDelay: '1.6s' }} />
      </g>
      <path
        d="M34 54h52v14a22 22 0 0 1-22 22h-8a22 22 0 0 1-22-22z"
        fill="var(--surface)"
        stroke={ink}
        strokeWidth="2.6"
      />
      <path d="M86 60h4a8 8 0 0 1 0 16h-6" fill="none" stroke={ink} strokeWidth="2.6" />
      <path d="M28 94h64" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M50 66c3 4 9 6 14 2" fill="none" stroke="var(--clay)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function SproutSpot({ size = 132 }: SpotProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={styles.spot}>
      <circle cx="60" cy="62" r="50" fill={soft} />
      <g className={styles.sway} style={{ transformOrigin: '60px 78px' }}>
        <path d="M60 78V48" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M60 58c-16 0-22-10-22-20 14 0 22 8 22 20z" fill="var(--sage)" />
        <path d="M60 50c0-14 8-22 22-22 0 12-8 22-22 22z" fill={ink} />
      </g>
      <path d="M40 78h40l-5 22H45z" fill="var(--clay)" />
      <rect x="37" y="74" width="46" height="8" rx="2" fill="color-mix(in srgb, var(--clay) 75%, #000)" />
    </svg>
  );
}

export function TraySpot({ size = 132 }: SpotProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={styles.spot}>
      <circle cx="60" cy="62" r="50" fill={soft} />
      <g className={styles.float}>
        <path
          d="M74 22 96 30 70 46 66 38z"
          fill="var(--surface)"
          stroke={ink}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M66 38l30-8" stroke={ink} strokeWidth="2.2" />
        <path
          d="M44 34c6-6 14-8 22-4"
          fill="none"
          stroke={ink}
          strokeWidth="2"
          strokeDasharray="3 5"
          strokeLinecap="round"
          opacity="0.6"
        />
      </g>
      <path
        d="M26 66l10-14h48l10 14v22a6 6 0 0 1-6 6H32a6 6 0 0 1-6-6z"
        fill="var(--surface)"
        stroke={ink}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M26 66h20l4 8h20l4-8h20" fill="none" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  );
}

export function NotebookSpot({ size = 132 }: SpotProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={styles.spot}>
      <circle cx="60" cy="62" r="50" fill={soft} />
      <rect x="36" y="26" width="50" height="66" rx="6" fill="var(--surface)" stroke={ink} strokeWidth="2.6" />
      <path d="M46 26v66" stroke={ink} strokeWidth="2.6" />
      <g stroke="var(--ink-4)" strokeWidth="2.2" strokeLinecap="round">
        <path d="M54 44h22" />
        <path d="M54 54h18" />
        <path d="M54 64h20" />
      </g>
      <g className={styles.write}>
        <path
          d="M78 74 96 52l6 5-18 22-8 3z"
          fill="var(--amber)"
          stroke={ink}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

export function SunsetSpot({ size = 132 }: SpotProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={styles.spot}>
      <circle cx="60" cy="62" r="50" fill={soft} />
      <g className={styles.rise}>
        <circle cx="60" cy="70" r="20" fill="var(--amber)" />
      </g>
      <path d="M10 74c20-8 34-6 50 0s32 8 50 0v36H10z" fill="var(--sage)" />
      <path d="M10 86c22-6 40-4 56 2s30 4 44 0v22H10z" fill={ink} />
    </svg>
  );
}
