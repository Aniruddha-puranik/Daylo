import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from '@/lib/quick-add';

// Tuesday, 15 December 2026, weeks starting on Monday.
const context = { today: '2026-12-15', weekStartsOn: 1 as const };
const parse = (input: string) => parseQuickAdd(input, context);

describe('quick add', () => {
  it('leaves plain text alone', () => {
    const result = parse('Write the quarterly report');
    expect(result).toMatchObject({ title: 'Write the quarterly report', dueDate: null, dueTime: null, tokens: [] });
  });

  it('reads a full sentence', () => {
    const result = parse('Call mom tomorrow at 5pm #home !1 ~15m');
    expect(result).toMatchObject({
      title: 'Call mom',
      dueDate: '2026-12-16',
      dueTime: '17:00',
      projectName: 'home',
      priority: 1,
      estimate: 15,
    });
    expect(result.tokens.map((token) => token.kind)).toEqual(['date', 'time', 'project', 'priority', 'estimate']);
  });

  it('understands weekdays, next week and relative dates', () => {
    expect(parse('Gym friday').dueDate).toBe('2026-12-18');
    expect(parse('Standup tuesday').dueDate).toBe('2026-12-15');
    expect(parse('Plan next monday').dueDate).toBe('2026-12-21');
    expect(parse('Review next week').dueDate).toBe('2026-12-21');
    expect(parse('Renew in 3 days').dueDate).toBe('2026-12-18');
    expect(parse('Renew in two weeks').dueDate).toBe('2026-12-29');
  });

  it('understands calendar dates and rolls past ones into next year', () => {
    expect(parse('Party dec 31').dueDate).toBe('2026-12-31');
    expect(parse('Taxes 5th jan').dueDate).toBe('2027-01-05');
    expect(parse('Trip on March 3rd, 2028').dueDate).toBe('2028-03-03');
    expect(parse('Ship 2027-02-01').dueDate).toBe('2027-02-01');
    expect(parse('Feb 30 party').dueDate).toBeNull();
  });

  it('understands times', () => {
    expect(parse('Lunch at noon').dueTime).toBe('12:00');
    expect(parse('Call 9:30am').dueTime).toBe('09:30');
    expect(parse('Call 12am').dueTime).toBe('00:00');
    expect(parse('Sync 14:45').dueTime).toBe('14:45');
    expect(parse('Meet at 3').dueTime).toBe('15:00');
    expect(parse('Meet at 9').dueTime).toBe('09:00');
    // A time alone schedules it today.
    expect(parse('Meet at 3').dueDate).toBe('2026-12-15');
  });

  it('understands repeats and schedules the first occurrence', () => {
    const weekdays = parse('Standup every weekday 9:30am');
    expect(weekdays.title).toBe('Standup');
    expect(weekdays.repeat).toEqual({ freq: 'weekly', interval: 1, weekdays: [1, 2, 3, 4, 5] });
    expect(weekdays.dueDate).toBe('2026-12-15');

    const monThu = parse('Run every mon and thu');
    expect(monThu.repeat?.weekdays).toEqual([1, 4]);
    expect(monThu.dueDate).toBe('2026-12-17');

    expect(parse('Water plants every other day').repeat).toEqual({ freq: 'daily', interval: 2, weekdays: [] });
    expect(parse('Rent monthly').repeat?.freq).toBe('monthly');
    expect(parse('Backup every 3 weeks').repeat).toMatchObject({ freq: 'weekly', interval: 3 });
  });

  it('does not misread ordinary words', () => {
    expect(parse('Buy 2 apples').dueTime).toBeNull();
    expect(parse('Read chapter 3 a day').dueTime).toBeNull();
    expect(parse('Email tom@site.com about #budget').projectName).toBe('budget');
    expect(parse('Mondays are hard').dueDate).toBeNull();
    expect(parse('The may report').dueDate).toBeNull();
  });
});
