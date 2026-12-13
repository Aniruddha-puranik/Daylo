import { useCallback, useEffect, useRef, useState } from 'react';
import { breathingMomentAt, type BreathingPattern } from '@/lib/breathing';

export type BreathingStatus = 'idle' | 'running' | 'paused' | 'complete';

const TICK_MS = 200;

/**
 * Drives a guided breathing session. Time is measured from timestamps rather than by counting
 * ticks, so a throttled background tab never drifts out of step.
 */
export function useBreathingSession(
  pattern: BreathingPattern,
  rounds: number,
  { onPhaseChange, onComplete }: { onPhaseChange?: (phaseIndex: number) => void; onComplete?: () => void } = {},
) {
  const [status, setStatus] = useState<BreathingStatus>('idle');
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  const banked = useRef(0);
  const lastPhaseKey = useRef('');
  const callbacks = useRef({ onPhaseChange, onComplete });
  useEffect(() => {
    callbacks.current = { onPhaseChange, onComplete };
  });

  const moment = breathingMomentAt(pattern, rounds, elapsed);

  useEffect(() => {
    if (status !== 'running') return;
    let finished = false;
    let id = 0;
    const tick = () => {
      if (finished) return;
      const seconds = banked.current + (performance.now() - startedAt.current) / 1000;
      const next = breathingMomentAt(pattern, rounds, seconds);
      setElapsed(seconds);
      if (next.done) {
        // Stop at once: a throttled tab can queue several ticks, and completion must fire only once.
        finished = true;
        window.clearInterval(id);
        setStatus('complete');
        callbacks.current.onComplete?.();
        return;
      }
      const phaseKey = `${next.round}:${next.phaseIndex}`;
      if (phaseKey !== lastPhaseKey.current) {
        lastPhaseKey.current = phaseKey;
        callbacks.current.onPhaseChange?.(next.phaseIndex);
      }
    };
    id = window.setInterval(tick, TICK_MS);
    tick();
    return () => window.clearInterval(id);
  }, [status, pattern, rounds]);

  const start = useCallback(() => {
    if (status === 'running') return;
    if (status !== 'paused') {
      banked.current = 0;
      lastPhaseKey.current = '';
      setElapsed(0);
    }
    startedAt.current = performance.now();
    setStatus('running');
  }, [status]);

  const pause = useCallback(() => {
    if (status !== 'running') return;
    banked.current += (performance.now() - startedAt.current) / 1000;
    setStatus('paused');
  }, [status]);

  const reset = useCallback(() => {
    banked.current = 0;
    lastPhaseKey.current = '';
    setElapsed(0);
    setStatus('idle');
  }, []);

  // Changing the exercise or its length starts over.
  useEffect(reset, [pattern, rounds, reset]);

  return { status, moment, elapsed, start, pause, reset };
}
