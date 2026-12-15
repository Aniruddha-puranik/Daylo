import { addDays, daysInMonth, fromParts, partsOf, weekdayOf, WEEKDAY_SHORT, type ISODate } from './dates';

export type RepeatFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type Repeat = {
  freq: RepeatFrequency;
  /** Every `interval` days / weeks / months / years. */
  interval: number;
  /** Weekly only: the weekdays it falls on (0 = Sunday). Empty means "same weekday as the due date". */
  weekdays: number[];
};

const WEEKDAYS = [1, 2, 3, 4, 5];
const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((value) => b.includes(value));

/**
 * The next due date after `from`. Monthly and yearly repeats keep their day of the month, falling back to the
 * month's last day when it is shorter: Jan 31 → Feb 28 → Mar 31, not Mar 28. `anchor` is the series' original
 * due date, which keeps that day stable across short months.
 */
export function nextOccurrence(from: ISODate, rule: Repeat, anchor: ISODate = from): ISODate {
  const interval = Math.max(1, Math.floor(rule.interval));

  switch (rule.freq) {
    case 'daily':
      return addDays(from, interval);

    case 'weekly': {
      if (rule.weekdays.length === 0) return addDays(from, 7 * interval);
      const days = [...new Set(rule.weekdays)].sort((a, b) => a - b);
      const current = weekdayOf(from);
      // Later in the same week (weeks start on Sunday for the rule's purposes).
      const later = days.find((day) => day > current);
      if (later !== undefined) return addDays(from, later - current);
      // Otherwise the first listed day, `interval` weeks after this week's Sunday.
      const sunday = addDays(from, -current);
      return addDays(sunday, 7 * interval + days[0]!);
    }

    case 'monthly': {
      const { year, month } = partsOf(from);
      const target = month + interval;
      const targetYear = year + Math.floor(target / 12);
      const targetMonth = ((target % 12) + 12) % 12;
      const day = Math.min(partsOf(anchor).day, daysInMonth(targetYear, targetMonth));
      return fromParts(targetYear, targetMonth, day);
    }

    case 'yearly': {
      const { year } = partsOf(from);
      const { month, day } = partsOf(anchor);
      const targetYear = year + interval;
      return fromParts(targetYear, month, Math.min(day, daysInMonth(targetYear, month)));
    }
  }
}

/** The first date on or after `from` that the rule lands on (a weekday-only rule started on a Saturday moves to Monday). */
export function firstOccurrence(from: ISODate, rule: Repeat): ISODate {
  if (rule.freq !== 'weekly' || rule.weekdays.length === 0) return from;
  for (let offset = 0; offset < 7; offset += 1) {
    const candidate = addDays(from, offset);
    if (rule.weekdays.includes(weekdayOf(candidate))) return candidate;
  }
  return from;
}

export function describeRepeat(rule: Repeat): string {
  const n = Math.max(1, rule.interval);
  switch (rule.freq) {
    case 'daily':
      return n === 1 ? 'Every day' : `Every ${n} days`;
    case 'weekly': {
      if (n === 1 && sameSet(rule.weekdays, WEEKDAYS)) return 'Every weekday';
      if (n === 1 && rule.weekdays.length === 7) return 'Every day';
      const unit = n === 1 ? 'Every week' : `Every ${n} weeks`;
      if (rule.weekdays.length === 0) return unit;
      const days = [...rule.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((day) => WEEKDAY_SHORT[day]);
      return n === 1 ? `Every ${days.join(', ')}` : `${unit} on ${days.join(', ')}`;
    }
    case 'monthly':
      return n === 1 ? 'Every month' : `Every ${n} months`;
    case 'yearly':
      return n === 1 ? 'Every year' : `Every ${n} years`;
  }
}

export const REPEAT_PRESETS: { label: string; rule: Repeat }[] = [
  { label: 'Every day', rule: { freq: 'daily', interval: 1, weekdays: [] } },
  { label: 'Every weekday', rule: { freq: 'weekly', interval: 1, weekdays: WEEKDAYS } },
  { label: 'Every week', rule: { freq: 'weekly', interval: 1, weekdays: [] } },
  { label: 'Every 2 weeks', rule: { freq: 'weekly', interval: 2, weekdays: [] } },
  { label: 'Every month', rule: { freq: 'monthly', interval: 1, weekdays: [] } },
  { label: 'Every year', rule: { freq: 'yearly', interval: 1, weekdays: [] } },
];
