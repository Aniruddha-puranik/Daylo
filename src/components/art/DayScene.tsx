'use client';

import { useEffect, useId, useState } from 'react';
import styles from './DayScene.module.css';

/**
 * The sky outside your window: the sun travels its arc through the day, dusk warms the hills,
 * and at night the moon and stars come out. Drawn in SVG, so it is crisp and weighs almost nothing.
 */

export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

const PALETTES: Record<
  Phase,
  { sky: [string, string, string]; hills: [string, string, string]; glow: string; body: string }
> = {
  dawn: {
    sky: ['#f3c9a8', '#f7dcc0', '#e9ecdf'],
    hills: ['#9db89f', '#6f9677', '#3f6a4d'],
    glow: '#ffd9a8',
    body: '#ffcf8a',
  },
  day: {
    sky: ['#a9d1e6', '#cfe5ec', '#eef3e6'],
    hills: ['#a9c9a2', '#79a57c', '#46775a'],
    glow: '#fff3c4',
    body: '#ffe08a',
  },
  dusk: {
    sky: ['#5d5a8c', '#d98b7a', '#f2c39a'],
    hills: ['#7d7f8f', '#555f6f', '#2f3b45'],
    glow: '#ffb38a',
    body: '#ff9f6e',
  },
  night: {
    sky: ['#0f1a2e', '#1b2c45', '#2b4058'],
    hills: ['#26394a', '#1a2a38', '#0f1b26'],
    glow: '#c9d8ff',
    body: '#eef2ff',
  },
};

export function phaseOf(hour: number): Phase {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

/** Position on a gentle arc: 0 = rising on the left, 1 = setting on the right. */
function arc(progress: number) {
  const t = Math.min(1, Math.max(0, progress));
  return { x: 60 + t * 680, y: 150 - Math.sin(t * Math.PI) * 105 };
}

const STARS = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 137.5) % 800,
  y: 12 + ((i * 53) % 110),
  r: i % 5 === 0 ? 1.6 : 1,
  delay: (i % 7) * 0.6,
}));

export function DayScene({ className }: { className?: string }) {
  // Render a neutral daytime sky on the server; switch to the real time once mounted.
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${uid}`;
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  const hour = now ? now.getHours() + now.getMinutes() / 60 : 12;
  const phase = phaseOf(hour);
  const palette = PALETTES[phase];
  const night = phase === 'night';
  // Sun: 6:00 → 20:00. Moon: 20:00 → 6:00.
  const body = night ? arc(((hour + 24 - 20) % 24) / 10) : arc((hour - 6) / 14);

  return (
    <svg
      className={`${styles.scene} ${className ?? ''}`}
      viewBox="0 0 800 220"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`${phase === 'day' ? 'Daytime' : phase.charAt(0).toUpperCase() + phase.slice(1)} sky over green hills`}
      data-phase={phase}
    >
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.sky[0]} />
          <stop offset="0.6" stopColor={palette.sky[1]} />
          <stop offset="1" stopColor={palette.sky[2]} />
        </linearGradient>
        <radialGradient id={id('glow')}>
          <stop offset="0" stopColor={palette.glow} stopOpacity="0.85" />
          <stop offset="1" stopColor={palette.glow} stopOpacity="0" />
        </radialGradient>
        <mask id={id('crescent')}>
          <circle r="16" fill="#fff" />
          <circle r="14" cx="8" cy="-6" fill="#000" />
        </mask>
        <linearGradient id={id('mist')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity={night ? 0.04 : 0.28} />
        </linearGradient>
      </defs>

      <rect className={styles.sky} width="800" height="220" fill={`url(#${id('sky')})`} />

      {night && (
        <g className={styles.stars}>
          {STARS.map((star) => (
            <circle
              key={`${star.x}-${star.y}`}
              cx={star.x}
              cy={star.y}
              r={star.r}
              fill="#fff"
              style={{ animationDelay: `${star.delay}s` }}
            />
          ))}
        </g>
      )}

      <g className={styles.body} style={{ transform: `translate(${body.x}px, ${body.y}px)` }}>
        <circle r={night ? 46 : 70} fill={`url(#${id('glow')})`} className={styles.halo} opacity={night ? 0.5 : 1} />
        {night ? (
          <circle r="16" fill={palette.body} mask={`url(#${id('crescent')})`} />
        ) : (
          <circle r="19" fill={palette.body} />
        )}
      </g>

      {!night && (
        <g className={styles.clouds} fill="#fff" opacity={phase === 'dusk' ? 0.35 : 0.75}>
          <g className={styles.cloudA}>
            <ellipse cx="150" cy="52" rx="46" ry="12" />
            <ellipse cx="176" cy="44" rx="26" ry="13" />
          </g>
          <g className={styles.cloudB}>
            <ellipse cx="560" cy="34" rx="38" ry="9" />
            <ellipse cx="580" cy="28" rx="20" ry="10" />
          </g>
          <g className={styles.cloudC}>
            <ellipse cx="390" cy="72" rx="30" ry="7" />
          </g>
        </g>
      )}

      {phase === 'day' && (
        <g className={styles.birds} fill="none" stroke="#46775a" strokeWidth="1.6" strokeLinecap="round">
          <path d="M0 0q5 -5 10 0q5 -5 10 0" />
          <path d="M26 -10q4 -4 8 0q4 -4 8 0" />
        </g>
      )}

      <path
        className={styles.hillFar}
        fill={palette.hills[0]}
        d="M0 150 C120 118 220 128 330 140 C450 152 560 112 680 118 C740 121 780 130 800 134 V220 H0Z"
      />
      <path
        className={styles.hillMid}
        fill={palette.hills[1]}
        d="M0 172 C90 150 190 150 300 166 C420 184 520 150 640 156 C720 160 770 170 800 176 V220 H0Z"
      />
      <g fill={palette.hills[2]} className={styles.trees}>
        <path d="M612 162 l9 -26 l9 26z" />
        <path d="M630 164 l7 -19 l7 19z" />
        <path d="M118 168 l8 -22 l8 22z" />
      </g>
      <path
        className={styles.hillNear}
        fill={palette.hills[2]}
        d="M0 196 C140 178 260 182 380 194 C500 206 620 184 800 192 V220 H0Z"
      />
      <rect width="800" height="220" fill={`url(#${id('mist')})`} />
    </svg>
  );
}
