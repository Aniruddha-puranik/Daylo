'use client';

import { useEffect, useState } from 'react';
import { phaseOf, type Phase } from '@/components/art/DayScene';
import styles from './Ambient.module.css';

const currentPhase = (): Phase => {
  const now = new Date();
  return phaseOf(now.getHours() + now.getMinutes() / 60);
};

/**
 * A soft glow behind the whole app that follows the time of day, in step with the sky on Today: peach at dawn,
 * airy blue and mint by day, amber at dusk, deep indigo at night. It gives the glass surfaces something to blur.
 */
export function Ambient() {
  // Daytime on the server; the real phase once mounted.
  const [phase, setPhase] = useState<Phase>('day');
  useEffect(() => {
    const tick = () => setPhase(currentPhase());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 5 * 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className={styles.ambient} data-phase={phase} aria-hidden="true">
      <span className={styles.one} />
      <span className={styles.two} />
      <span className={styles.three} />
    </div>
  );
}
