import {
  addDays,
  daysInMonth,
  diffDays,
  fromParts,
  isISODate,
  partsOf,
  startOfWeek,
  weekdayOf,
  type ISODate,
  type WeekStart,
} from './dates';
import { firstOccurrence, type Repeat } from './recurrence';

/**
 * Natural-language task entry: "Call mom tomorrow 5pm #home !1 every sunday ~15m".
 * Everything recognised is lifted out of the title and reported as tokens, so the composer can show what it
 * understood before the task is saved.
 */

export type Priority = 1 | 2 | 3 | 4;
export type TokenKind = 'date' | 'time' | 'repeat' | 'project' | 'priority' | 'estimate';

export type Token = { kind: TokenKind; start: number; end: number; text: string };

export type ParsedTask = {
  title: string;
  dueDate: ISODate | null;
  dueTime: string | null;
  repeat: Repeat | null;
  projectName: string | null;
  priority: Priority | null;
  estimate: number | null;
  tokens: Token[];
};

type Context = { today: ISODate; weekStartsOn: WeekStart };
type Result = Partial<Omit<ParsedTask, 'title' | 'tokens'>>;
type Rule = { kind: TokenKind; pattern: RegExp; read: (groups: string[], context: Context) => Result | null };

const B = '(?<![\\p{L}\\p{N}_#!~])';
const E = '(?![\\p{L}\\p{N}_])';
const WEEKDAY =
  'sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?';
const MONTH =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

const rx = (source: string) => new RegExp(`${B}(?:${source})${E}`, 'giu');
const weekdayIndex = (word: string) => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(word.slice(0, 3));
const monthIndex = (word: string) =>
  ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(word.slice(0, 3));
const count = (word: string) => NUMBER_WORDS[word] ?? Number(word);
const lower = (value: string | undefined) => (value ?? '').toLowerCase();

function weekly(weekdays: number[], interval = 1): Repeat {
  return { freq: 'weekly', interval, weekdays: [...new Set(weekdays)].sort((a, b) => a - b) };
}

function unitRepeat(unit: string, interval: number): Repeat {
  const freq = unit.startsWith('day')
    ? 'daily'
    : unit.startsWith('week')
      ? 'weekly'
      : unit.startsWith('month')
        ? 'monthly'
        : 'yearly';
  return { freq, interval, weekdays: [] };
}

/** The next `weekday` on or after today. */
function upcomingWeekday(weekday: number, today: ISODate): ISODate {
  return addDays(today, (weekday - weekdayOf(today) + 7) % 7);
}

function calendarDate(month: number, day: number, year: number | null, today: ISODate): ISODate | null {
  const thisYear = partsOf(today).year;
  const targetYear = year ?? thisYear;
  if (day < 1 || day > daysInMonth(targetYear, month)) return null;
  const date = fromParts(targetYear, month, day);
  // "Jan 5" written in December means next January.
  if (year === null && diffDays(today, date) < 0)
    return fromParts(thisYear + 1, month, Math.min(day, daysInMonth(thisYear + 1, month)));
  return date;
}

function clock(hourText: string, minuteText: string | undefined, meridiem: string | undefined): string | null {
  let hour = Number(hourText);
  const minute = minuteText ? Number(minuteText) : 0;
  if (minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    const pm = meridiem.startsWith('p');
    hour = (hour % 12) + (pm ? 12 : 0);
  } else if (hour > 23) {
    return null;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

const RULES: Rule[] = [
  // ---- repeats (before dates, so "every monday" is not read as "monday") ----
  {
    kind: 'repeat',
    pattern: rx('every\\s+weekday|weekdays'),
    read: () => ({ repeat: weekly([1, 2, 3, 4, 5]) }),
  },
  {
    kind: 'repeat',
    pattern: rx('every\\s+weekend|weekends'),
    read: () => ({ repeat: weekly([0, 6]) }),
  },
  {
    kind: 'repeat',
    pattern: rx(`every\\s+((?:${WEEKDAY})(?:\\s*(?:,|and|&)\\s*(?:${WEEKDAY}))*)`),
    read: ([days = '']) => ({
      repeat: weekly(
        days
          .split(/\s*(?:,|and|&)\s*/i)
          .map((day) => weekdayIndex(day.toLowerCase()))
          .filter((day) => day >= 0),
      ),
    }),
  },
  {
    kind: 'repeat',
    pattern: rx('every\\s+(\\d{1,3}|two|three|four|five|six)\\s+(days?|weeks?|months?|years?)'),
    read: ([n = '1', unit = '']) => ({ repeat: unitRepeat(lower(unit), count(lower(n))) }),
  },
  {
    kind: 'repeat',
    pattern: rx('every\\s+(other\\s+)?(day|week|month|year)'),
    read: ([other, unit = '']) => ({ repeat: unitRepeat(lower(unit), other ? 2 : 1) }),
  },
  {
    kind: 'repeat',
    pattern: rx('(daily|weekly|monthly|yearly|annually)'),
    read: ([word = '']) => {
      const unit = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year', annually: 'year' }[lower(word)];
      return unit ? { repeat: unitRepeat(unit, 1) } : null;
    },
  },

  // ---- dates ----
  { kind: 'date', pattern: rx('today|tonight'), read: (_, { today }) => ({ dueDate: today }) },
  { kind: 'date', pattern: rx('tomorrow|tmrw|tmr'), read: (_, { today }) => ({ dueDate: addDays(today, 1) }) },
  {
    kind: 'date',
    pattern: rx('next\\s+week'),
    read: (_, { today, weekStartsOn }) => ({ dueDate: addDays(startOfWeek(today, weekStartsOn), 7) }),
  },
  {
    kind: 'date',
    pattern: rx('next\\s+month'),
    read: (_, { today }) => {
      const { year, month } = partsOf(today);
      return { dueDate: fromParts(year, month + 1, 1) };
    },
  },
  {
    kind: 'date',
    pattern: rx('in\\s+(\\d{1,3}|a|an|one|two|three|four|five|six)\\s+(days?|weeks?|months?)'),
    read: ([n = '1', unit = ''], { today }) => {
      const amount = count(lower(n));
      const u = lower(unit);
      if (u.startsWith('day')) return { dueDate: addDays(today, amount) };
      if (u.startsWith('week')) return { dueDate: addDays(today, amount * 7) };
      const { year, month, day } = partsOf(today);
      const target = month + amount;
      const targetYear = year + Math.floor(target / 12);
      const targetMonth = target % 12;
      return { dueDate: fromParts(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth))) };
    },
  },
  {
    kind: 'date',
    pattern: rx(`next\\s+(${WEEKDAY})`),
    read: ([day = ''], { today, weekStartsOn }) => {
      const nextWeek = addDays(startOfWeek(today, weekStartsOn), 7);
      const offset = (weekdayIndex(lower(day)) - weekStartsOn + 7) % 7;
      return { dueDate: addDays(nextWeek, offset) };
    },
  },
  {
    kind: 'date',
    pattern: rx(`(?:on\\s+|this\\s+)?(${WEEKDAY})`),
    read: ([day = ''], { today }) => ({ dueDate: upcomingWeekday(weekdayIndex(lower(day)), today) }),
  },
  {
    kind: 'date',
    pattern: rx('(\\d{4}-\\d{2}-\\d{2})'),
    read: ([iso = '']) => (isISODate(iso) ? { dueDate: iso } : null),
  },
  {
    kind: 'date',
    pattern: rx(`(?:on\\s+)?(${MONTH})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`),
    read: ([month = '', day = '1', year], { today }) => {
      const date = calendarDate(monthIndex(lower(month)), Number(day), year ? Number(year) : null, today);
      return date ? { dueDate: date } : null;
    },
  },
  {
    kind: 'date',
    pattern: rx(`(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH})(?:,?\\s+(\\d{4}))?`),
    read: ([day = '1', month = '', year], { today }) => {
      const date = calendarDate(monthIndex(lower(month)), Number(day), year ? Number(year) : null, today);
      return date ? { dueDate: date } : null;
    },
  },

  // ---- times ----
  {
    kind: 'time',
    pattern: rx('(?:at\\s+|@\\s*)?(\\d{1,2})(?::([0-5]\\d))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)'),
    read: ([h = '', m, meridiem]) => {
      const time = clock(h, m, lower(meridiem).replace(/\./g, ''));
      return time ? { dueTime: time } : null;
    },
  },
  { kind: 'time', pattern: rx('(?:at\\s+)?(?:noon|midday)'), read: () => ({ dueTime: '12:00' }) },
  {
    kind: 'time',
    pattern: rx('(?:at\\s+|@\\s*)?([01]?\\d|2[0-3]):([0-5]\\d)'),
    read: ([h = '', m]) => {
      const time = clock(h, m, undefined);
      return time ? { dueTime: time } : null;
    },
  },
  {
    // "at 5" with no am/pm: 1–6 means afternoon, which is what people mean when planning a day.
    kind: 'time',
    pattern: rx('(?:at|@)\\s*(\\d{1,2})'),
    read: ([h = '']) => {
      const hour = Number(h);
      if (hour > 23) return null;
      return { dueTime: clock(String(hour >= 1 && hour <= 6 ? hour + 12 : hour), undefined, undefined) };
    },
  },

  // ---- tags ----
  {
    kind: 'project',
    pattern: /(?<=^|\s)#([\p{L}\p{N}][\p{L}\p{N}_-]*)/giu,
    read: ([name = '']) => ({ projectName: name }),
  },
  {
    kind: 'priority',
    pattern: /(?<=^|\s)(?:!([1-3])|p([1-3]))(?![\p{L}\p{N}_])/giu,
    read: ([bang, p]) => ({ priority: Number(bang ?? p) as Priority }),
  },
  {
    kind: 'estimate',
    pattern: rx('(?:~\\s*|for\\s+)(\\d{1,3}(?:\\.\\d)?)\\s*(m|mins?|minutes?|h|hrs?|hours?)'),
    read: ([amount = '0', unit = '']) => {
      const value = Number(amount) * (lower(unit).startsWith('h') ? 60 : 1);
      const minutes = Math.round(value);
      return minutes > 0 && minutes <= 24 * 60 ? { estimate: minutes } : null;
    },
  },
];

const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) =>
  a.start < b.end && b.start < a.end;

export function parseQuickAdd(input: string, context: Context): ParsedTask {
  const tokens: Token[] = [];
  const found: Result = {};
  const seen = new Set<TokenKind>();

  for (const rule of RULES) {
    if (seen.has(rule.kind)) continue;
    rule.pattern.lastIndex = 0;
    for (const match of input.matchAll(rule.pattern)) {
      const start = match.index;
      const span = { start, end: start + match[0].length };
      if (tokens.some((token) => overlaps(token, span))) continue;
      const result = rule.read(match.slice(1) as string[], context);
      if (!result) continue;
      Object.assign(found, result);
      tokens.push({ kind: rule.kind, ...span, text: match[0] });
      seen.add(rule.kind);
      break;
    }
  }

  tokens.sort((a, b) => a.start - b.start);
  let title = '';
  let cursor = 0;
  for (const token of tokens) {
    title += `${input.slice(cursor, token.start)} `;
    cursor = token.end;
  }
  title += input.slice(cursor);

  const repeat = found.repeat ?? null;
  let dueDate = found.dueDate ?? null;
  if (repeat && !dueDate) dueDate = firstOccurrence(context.today, repeat);
  else if (repeat && dueDate) dueDate = firstOccurrence(dueDate, repeat);
  // A time on its own means today.
  if (found.dueTime && !dueDate) dueDate = context.today;

  return {
    title: title.replace(/\s+/g, ' ').trim(),
    dueDate,
    dueTime: found.dueTime ?? null,
    repeat,
    projectName: found.projectName ?? null,
    priority: found.priority ?? null,
    estimate: found.estimate ?? null,
    tokens,
  };
}
