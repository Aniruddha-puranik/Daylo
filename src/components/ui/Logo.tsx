import { useId } from 'react';
import { BRAND } from '@/lib/brand';
import styles from './Logo.module.css';

/** The Daylo mark: the "D" drawn as a sun rising over a calm horizon. It lifts a little on hover. */
export function LogoMark({ size = 30 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={styles.mark}>
      <defs>
        <linearGradient id={`sun-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BRAND.sunTop} />
          <stop offset="1" stopColor={BRAND.sunBottom} />
        </linearGradient>
        <clipPath id={`tile-${id}`}>
          <rect width="32" height="32" rx="9" />
        </clipPath>
      </defs>
      <g clipPath={`url(#tile-${id})`}>
        <rect width="32" height="32" fill={BRAND.ground} />
        <g className={styles.sun}>
          <path d={BRAND.sunPath} fill={`url(#sun-${id})`} />
          {BRAND.stripes.map((stripe) => (
            <rect key={stripe.y} x="6" y={stripe.y} width="20" height={stripe.height} fill={BRAND.ground} />
          ))}
        </g>
      </g>
    </svg>
  );
}

export function Logo() {
  return (
    <span className={styles.logo}>
      <LogoMark />
      <span className={`display ${styles.word}`}>Daylo</span>
    </span>
  );
}
