import { diffDays, type ISODate } from '@/lib/dates';

/** One quiet line a day, written for Daylo. Picked by date, so it stays the same all day. */
const THOUGHTS = [
  'Small steps still move you forward.',
  'Do the one thing that makes the rest easier.',
  'Rest is part of the work, not a break from it.',
  'A clear list makes a quiet mind.',
  'Begin where you are. Use what you have.',
  'Progress hides in the ordinary days.',
  'Slow is smooth, and smooth is fast.',
  'Leave a little room in the day for the unexpected.',
  'Finish one thing before you start the next.',
  'You do not have to do it all today.',
  'A short walk can solve a long problem.',
  'Be kind to the person who will read this list tomorrow.',
  'The best plan is the one you can keep.',
  'Notice what went well, too.',
];

export function thoughtFor(day: ISODate): string {
  const index = ((diffDays('2026-01-01', day) % THOUGHTS.length) + THOUGHTS.length) % THOUGHTS.length;
  return THOUGHTS[index]!;
}
