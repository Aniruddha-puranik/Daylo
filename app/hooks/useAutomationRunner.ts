import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { toClockTime, toDateKey } from '@/lib/dates';
import type { Automation } from '@/lib/productivity';

const CHECK_INTERVAL_MS = 15_000;

function isDue(rule: Automation, now: Date, today: string): boolean {
  const isWeekend = now.getDay() === 0 || now.getDay() === 6;
  return (
    rule.enabled &&
    rule.lastRun !== today &&
    toClockTime(now) >= rule.time &&
    !(rule.cadence === 'weekdays' && isWeekend)
  );
}

/**
 * Runs due automation rules while the app is open. Each rule runs at most once per day;
 * `lastRun` is persisted, and an in-memory guard covers the gap before that write lands.
 */
export function useAutomationRunner(
  automations: Automation[],
  setAutomations: Dispatch<SetStateAction<Automation[]>>,
  onRun: (rule: Automation) => void,
): void {
  const onRunRef = useRef(onRun);
  const startedRuns = useRef(new Set<string>());
  useEffect(() => {
    onRunRef.current = onRun;
  });

  useEffect(() => {
    const runDue = () => {
      const now = new Date();
      const today = toDateKey(now);
      const due = automations.filter((rule) => {
        const runKey = `${rule.id}:${today}`;
        if (!isDue(rule, now, today) || startedRuns.current.has(runKey)) return false;
        startedRuns.current.add(runKey);
        return true;
      });
      if (!due.length) return;

      due.forEach((rule) => onRunRef.current(rule));
      const ranIds = new Set(due.map((rule) => rule.id));
      setAutomations((current) => current.map((rule) => (ranIds.has(rule.id) ? { ...rule, lastRun: today } : rule)));
    };

    runDue();
    const id = window.setInterval(runDue, CHECK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [automations, setAutomations]);
}
