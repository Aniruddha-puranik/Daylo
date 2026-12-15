/**
 * Calendar dates are stored as local `YYYY-MM-DD` strings and times as `HH:mm`.
 * A due date is a day on the user's calendar, not an instant, so it must not shift
 * when the time zone or daylight saving changes. Day arithmetic runs in UTC for the same reason.
 */

export type ISODate = string;
export type WeekStart = 0 | 1;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DAY_MS = 86_400_000;

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const pad = (value: number) => String(value).padStart(2, '0');

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m - 1);
}

export function isTime(value: unknown): value is string {
  return typeof value === 'string' && TIME.test(value);
}

export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now);
}

export function nowTime(now: Date = new Date()): string {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

/** Year, zero-based month and day of an ISO date. */
export function partsOf(iso: ISODate): { year: number; month: number; day: number } {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  return { year, month: month - 1, day };
}

function utcOf(iso: ISODate): number {
  const { year, month, day } = partsOf(iso);
  return Date.UTC(year, month, day);
}

function fromUtc(ms: number): ISODate {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function fromParts(year: number, month: number, day: number): ISODate {
  return fromUtc(Date.UTC(year, month, day));
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function addDays(iso: ISODate, days: number): ISODate {
  return fromUtc(utcOf(iso) + days * DAY_MS);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((utcOf(to) - utcOf(from)) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(iso: ISODate): number {
  return new Date(utcOf(iso)).getUTCDay();
}

export function startOfWeek(iso: ISODate, weekStartsOn: WeekStart): ISODate {
  const offset = (weekdayOf(iso) - weekStartsOn + 7) % 7;
  return addDays(iso, -offset);
}

export function weekDays(iso: ISODate, weekStartsOn: WeekStart): ISODate[] {
  const start = startOfWeek(iso, weekStartsOn);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/** Weekday indexes (0 = Sunday) in display order for the chosen week start. */
export function orderedWeekdays(weekStartsOn: WeekStart): number[] {
  return Array.from({ length: 7 }, (_, index) => (index + weekStartsOn) % 7);
}

/** A due date relative to today: "Today", "Tomorrow", "Friday", "Mar 4", "Mar 4, 2028". */
export function formatDay(iso: ISODate, today: ISODate): string {
  const delta = diffDays(today, iso);
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  if (delta === -1) return 'Yesterday';
  if (delta > 1 && delta < 7) return WEEKDAY_LONG[weekdayOf(iso)]!;
  const { year, month, day } = partsOf(iso);
  const label = `${MONTH_SHORT[month]} ${day}`;
  return year === partsOf(today).year ? label : `${label}, ${year}`;
}

/** A longer heading form: "Tuesday, Dec 15". */
export function formatLongDay(iso: ISODate): string {
  const { month, day } = partsOf(iso);
  return `${WEEKDAY_LONG[weekdayOf(iso)]}, ${MONTH_SHORT[month]} ${day}`;
}

export function formatTime(time: string, hour12 = true): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  if (!hour12) return `${pad(h)}:${pad(m)}`;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour} ${suffix}` : `${hour}:${pad(m)} ${suffix}`;
}

export function minutesOfDay(time: string): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
}

export function timeFromMinutes(total: number): string {
  const clamped = Math.min(23 * 60 + 59, Math.max(0, Math.round(total)));
  return `${pad(Math.floor(clamped / 60))}:${pad(clamped % 60)}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}
