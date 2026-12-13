'use client';

import { Check } from 'lucide-react';
import { useWorkspace } from './WorkspaceProvider';

/** Seven tappable dots, one per day of the current week, for a single habit. */
export function HabitWeek({ habit, className = '' }: { habit: string; className?: string }) {
  const { week, isHabitDone, toggleHabitDay } = useWorkspace();

  return (
    <div className={`weekdots ${className}`.trim()}>
      {week.map((day) => {
        const done = isHabitDone(habit, day.key);
        const weekday = day.date.toLocaleDateString(undefined, { weekday: 'long' });
        return (
          <button
            type="button"
            key={day.key}
            aria-label={`${weekday} ${habit}`}
            aria-pressed={done}
            title={`${day.date.toLocaleDateString()} · ${habit}`}
            className={`dot ${done ? 'on' : ''}`}
            onClick={() => toggleHabitDay(habit, day.key)}
          />
        );
      })}
    </div>
  );
}

export function HabitCheck({ habit, size = 11 }: { habit: string; size?: number }) {
  const { todayKey, isHabitDone, toggleHabitDay } = useWorkspace();
  const done = isHabitDone(habit, todayKey);

  return (
    <button
      type="button"
      className={`check ${done ? 'done' : ''}`}
      aria-label={`Mark ${habit} ${done ? 'incomplete' : 'complete'}`}
      onClick={() => toggleHabitDay(habit, todayKey)}
    >
      {done && <Check size={size} />}
    </button>
  );
}
