import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffDays,
  formatDay,
  formatDuration,
  formatTime,
  isISODate,
  startOfWeek,
  timeFromMinutes,
  weekdayOf,
} from '@/lib/dates';

describe('dates', () => {
  it('validates ISO dates including month lengths', () => {
    expect(isISODate('2028-02-29')).toBe(true);
    expect(isISODate('2027-02-29')).toBe(false);
    expect(isISODate('2026-13-01')).toBe(false);
    expect(isISODate('26-1-1')).toBe(false);
  });

  it('does day arithmetic across month, year and DST boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31');
    expect(diffDays('2026-12-15', '2027-01-15')).toBe(31);
  });

  it('finds the start of the week for Sunday and Monday weeks', () => {
    expect(weekdayOf('2026-12-15')).toBe(2);
    expect(startOfWeek('2026-12-15', 1)).toBe('2026-12-14');
    expect(startOfWeek('2026-12-15', 0)).toBe('2026-12-13');
    expect(startOfWeek('2026-12-13', 1)).toBe('2026-12-07');
  });

  it('formats days relative to today', () => {
    const today = '2026-12-15';
    expect(formatDay(today, today)).toBe('Today');
    expect(formatDay('2026-12-16', today)).toBe('Tomorrow');
    expect(formatDay('2026-12-14', today)).toBe('Yesterday');
    expect(formatDay('2026-12-18', today)).toBe('Friday');
    expect(formatDay('2026-12-30', today)).toBe('Dec 30');
    expect(formatDay('2027-01-04', today)).toBe('Jan 4, 2027');
  });

  it('formats times and durations', () => {
    expect(formatTime('00:00')).toBe('12 AM');
    expect(formatTime('12:30')).toBe('12:30 PM');
    expect(formatTime('17:05')).toBe('5:05 PM');
    expect(formatTime('17:05', false)).toBe('17:05');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(90)).toBe('1h 30m');
    expect(timeFromMinutes(25 * 60)).toBe('23:59');
  });
});

describe('timer and breathing', async () => {
  const timer = await import('@/lib/timer');
  const breathing = await import('@/lib/breathing');
  const durations = { focus: 25, short: 5, long: 15 };

  it('keeps exact time from an end timestamp and survives pause', () => {
    let state = timer.start(timer.initialTimer(durations), 0);
    expect(timer.remainingAt(state, 60_000)).toBe(24 * 60_000);
    state = timer.pause(state, 60_000);
    expect(timer.remainingAt(state, 10 * 60_000)).toBe(24 * 60_000);
    state = timer.start(state, 10 * 60_000);
    expect(timer.remainingAt(state, 11 * 60_000)).toBe(23 * 60_000);
    expect(timer.formatClock(timer.remainingAt(state, 11 * 60_000))).toBe('23:00');
  });

  it('takes a long break after every fourth focus block', () => {
    let state = timer.initialTimer(durations);
    const modes: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      state = timer.advance(state, durations);
      modes.push(state.mode);
    }
    expect(modes).toEqual(['short', 'focus', 'short', 'focus', 'short', 'focus', 'long', 'focus']);
  });

  it('walks through breathing phases and finishes', () => {
    const box = breathing.BREATHING_PATTERNS.find((pattern) => pattern.id === 'box')!;
    expect(breathing.momentAt(box, 2, 0)).toMatchObject({ round: 0, phaseIndex: 0, secondsLeft: 4 });
    expect(breathing.momentAt(box, 2, 5.5)).toMatchObject({ phaseIndex: 1, secondsLeft: 3 });
    expect(breathing.momentAt(box, 2, 17)).toMatchObject({ round: 1, phaseIndex: 0 });
    expect(breathing.momentAt(box, 2, 32).done).toBe(true);
    expect(breathing.roundsFor(box, 3)).toBe(11);
  });
});
