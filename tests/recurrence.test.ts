import { describe, expect, it } from 'vitest';
import { describeRepeat, firstOccurrence, nextOccurrence, type Repeat } from '@/lib/recurrence';

const rule = (freq: Repeat['freq'], interval = 1, weekdays: number[] = []): Repeat => ({ freq, interval, weekdays });

describe('recurrence', () => {
  it('repeats daily and every n days', () => {
    expect(nextOccurrence('2026-12-31', rule('daily'))).toBe('2027-01-01');
    expect(nextOccurrence('2026-12-15', rule('daily', 3))).toBe('2026-12-18');
  });

  it('repeats weekly on the same weekday or on chosen weekdays', () => {
    expect(nextOccurrence('2026-12-15', rule('weekly'))).toBe('2026-12-22');
    // Weekdays: Friday → Monday.
    expect(nextOccurrence('2026-12-18', rule('weekly', 1, [1, 2, 3, 4, 5]))).toBe('2026-12-21');
    // Mon & Thu: Tue → Thu.
    expect(nextOccurrence('2026-12-15', rule('weekly', 1, [1, 4]))).toBe('2026-12-17');
    // Every 2 weeks on Monday: from Mon Dec 14 → Mon Dec 28.
    expect(nextOccurrence('2026-12-14', rule('weekly', 2, [1]))).toBe('2026-12-28');
  });

  it('keeps the day of month through short months', () => {
    expect(nextOccurrence('2027-01-31', rule('monthly'))).toBe('2027-02-28');
    expect(nextOccurrence('2027-02-28', rule('monthly'), '2027-01-31')).toBe('2027-03-31');
    expect(nextOccurrence('2026-11-15', rule('monthly', 3))).toBe('2027-02-15');
  });

  it('handles leap days yearly', () => {
    expect(nextOccurrence('2028-02-29', rule('yearly'))).toBe('2029-02-28');
    expect(nextOccurrence('2029-02-28', rule('yearly', 3), '2028-02-29')).toBe('2032-02-29');
  });

  it('moves the first date onto a matching weekday', () => {
    expect(firstOccurrence('2026-12-19', rule('weekly', 1, [1, 2, 3, 4, 5]))).toBe('2026-12-21');
    expect(firstOccurrence('2026-12-15', rule('daily'))).toBe('2026-12-15');
  });

  it('describes rules in plain words', () => {
    expect(describeRepeat(rule('weekly', 1, [1, 2, 3, 4, 5]))).toBe('Every weekday');
    expect(describeRepeat(rule('weekly', 1, [4, 1]))).toBe('Every Mon, Thu');
    expect(describeRepeat(rule('weekly', 2, [0]))).toBe('Every 2 weeks on Sun');
    expect(describeRepeat(rule('monthly', 1))).toBe('Every month');
  });
});
