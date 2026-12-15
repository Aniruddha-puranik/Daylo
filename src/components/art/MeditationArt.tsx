import type { Motif, Palette } from '@/lib/meditation';
import styles from './MeditationArt.module.css';

/** Background gradient [top, bottom] and the motif's ink and glow for each palette. */
export const PALETTES: Record<Palette, { from: string; to: string; ink: string; glow: string }> = {
  sage: { from: '#cfe3cf', to: '#7fae8c', ink: '#2f5d43', glow: '#f3f8e6' },
  sky: { from: '#cfe6f2', to: '#7fb2d1', ink: '#2c5875', glow: '#f2f9ff' },
  dusk: { from: '#f6c9a4', to: '#b77d8f', ink: '#5b3346', glow: '#ffe7c7' },
  plum: { from: '#ded1ee', to: '#9a84c0', ink: '#45336a', glow: '#f7f1ff' },
  night: { from: '#2c3e63', to: '#111a30', ink: '#e8edff', glow: '#9fb3ff' },
  amber: { from: '#fbe2a6', to: '#efa76a', ink: '#7a4a1c', glow: '#fff6d6' },
  slate: { from: '#d6dde3', to: '#8a9cab', ink: '#2e3d4a', glow: '#f6f8fa' },
  rose: { from: '#f8d6d2', to: '#d98f92', ink: '#6e2f3a', glow: '#fff0ec' },
};

function MotifShape({ motif, ink, glow }: { motif: Motif; ink: string; glow: string }) {
  switch (motif) {
    case 'enso':
      return (
        <g className={styles.turn}>
          <circle
            cx="100"
            cy="80"
            r="40"
            fill="none"
            stroke={ink}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="220 60"
            opacity="0.85"
          />
        </g>
      );
    case 'waves':
      return (
        <g fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" opacity="0.75">
          <path className={styles.slide} d="M10 70q22-14 45 0t45 0t45 0t45 0t45 0" />
          <path className={styles.slideSlow} d="M-35 92q22-14 45 0t45 0t45 0t45 0t45 0t45 0" opacity="0.7" />
          <path className={styles.slide} d="M10 114q22-14 45 0t45 0t45 0t45 0t45 0" opacity="0.5" />
        </g>
      );
    case 'cloud':
      return (
        <g className={styles.float}>
          <circle cx="100" cy="70" r="26" fill={glow} opacity="0.9" />
          <path d="M58 104a20 20 0 0 1 8-38 28 28 0 0 1 52-6 22 22 0 0 1 26 44z" fill="#fff" opacity="0.92" />
        </g>
      );
    case 'drops':
      return (
        <g>
          <circle cx="100" cy="84" r="10" fill={ink} opacity="0.85" />
          {[0, 1, 2].map((i) => (
            <circle
              key={i}
              className={styles.ripple}
              style={{ animationDelay: `${i * 1.6}s` }}
              cx="100"
              cy="84"
              r="14"
              fill="none"
              stroke={ink}
              strokeWidth="2.5"
            />
          ))}
        </g>
      );
    case 'moon':
      return (
        <g>
          {[
            [40, 30],
            [160, 42],
            [140, 120],
            [52, 110],
            [176, 92],
          ].map(([x, y], i) => (
            <circle
              key={i}
              className={styles.twinkle}
              style={{ animationDelay: `${i * 0.7}s` }}
              cx={x}
              cy={y}
              r="2"
              fill={ink}
            />
          ))}
          <circle cx="100" cy="78" r="44" fill={glow} opacity="0.18" className={styles.pulse} />
          <path d="M112 44a36 36 0 1 0 22 62 30 30 0 1 1-22-62z" fill={ink} />
        </g>
      );
    case 'sun':
      return (
        <g>
          <circle cx="100" cy="96" r="56" fill={glow} opacity="0.55" className={styles.pulse} />
          <circle cx="100" cy="96" r="30" fill="#fff4cf" />
          <path d="M0 120h200v40H0z" fill={ink} opacity="0.18" />
        </g>
      );
    case 'spark':
      return (
        <g className={styles.turnSlow}>
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              d="M100 40v18"
              stroke={ink}
              strokeWidth="5"
              strokeLinecap="round"
              transform={`rotate(${i * 45} 100 80)`}
              opacity={i % 2 ? 0.45 : 0.9}
            />
          ))}
          <circle cx="100" cy="80" r="10" fill={ink} />
        </g>
      );
    case 'heart':
      return (
        <g className={styles.beat}>
          <circle cx="100" cy="80" r="46" fill={glow} opacity="0.6" />
          <path
            d="M100 104c-24-16-34-28-34-42a16 16 0 0 1 34-6 16 16 0 0 1 34 6c0 14-10 26-34 42z"
            fill={ink}
            opacity="0.9"
          />
        </g>
      );
    case 'leaf':
      return (
        <g className={styles.sway}>
          <path d="M100 130V70" stroke={ink} strokeWidth="4" strokeLinecap="round" />
          <path d="M100 88c-26 0-36-16-36-34 22 0 36 14 36 34z" fill={ink} opacity="0.65" />
          <path d="M100 76c0-24 14-38 38-38 0 20-14 38-38 38z" fill={ink} opacity="0.9" />
        </g>
      );
    case 'peaks':
      return (
        <g>
          <circle cx="132" cy="56" r="16" fill={glow} className={styles.pulse} />
          <path d="M0 132l52-58 30 30 36-46 82 74z" fill={ink} opacity="0.55" />
          <path d="M0 140l70-42 40 22 40-26 50 46z" fill={ink} opacity="0.85" />
        </g>
      );
  }
}

export function MeditationArt({ motif, palette, className }: { motif: Motif; palette: Palette; className?: string }) {
  const colors = PALETTES[palette];
  return (
    <div
      className={`${styles.art} ${className ?? ''}`}
      style={{ background: `linear-gradient(160deg, ${colors.from}, ${colors.to})` }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" className={styles.svg}>
        <MotifShape motif={motif} ink={colors.ink} glow={colors.glow} />
      </svg>
    </div>
  );
}
