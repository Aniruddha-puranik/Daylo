export type WeekDay = { key: string; initial: string; date: Date };

const pad = (value: number) => String(value).padStart(2, '0');

/** Local-time `YYYY-MM-DD` key, used to bucket habit check-ins and focus sessions by day. */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local `HH:MM` clock string, comparable lexically with `<input type="time">` values. */
export function toClockTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The Monday-to-Sunday week containing `anchor`. */
export function getWeekDays(anchor: Date = new Date()): WeekDay[] {
  const monday = new Date(anchor);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekday = new Intl.DateTimeFormat('en', { weekday: 'short' });

  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + offset);
    return { key: toDateKey(date), initial: weekday.format(date).charAt(0), date };
  });
}

export function formatMinutes(minutes: number): string {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}

export function formatCountdown(totalSeconds: number): string {
  return `${pad(Math.floor(totalSeconds / 60))}:${pad(totalSeconds % 60)}`;
}

export function greetingFor(hour: number, name: string): string {
  if (hour < 4 || hour >= 22) return `Night owl hours, ${name}.`;
  if (hour < 6) return `You're an early bird, ${name}!`;
  if (hour < 12) return `Good morning, ${name}!`;
  if (hour < 17) return `Good afternoon, ${name}!`;
  return `Good evening, ${name}!`;
}
