import { addDays, type ISODate } from './dates';
import type { Task } from './db/schema';
import { DEFAULT_BLOCK_MINUTES } from './timeline';

/*
 * Calendar files (RFC 5545). Daylo keeps everything on the device, so it cannot wake itself up to remind anyone
 * while it is closed. A calendar app can: exporting tasks with alarms hands the reminders to the phone's or
 * computer's own calendar, which rings even when Daylo is not open.
 */

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/** All-day tasks remind at this time on their day. */
const ALL_DAY_ALERT_MINUTES = 9 * 60;

/** Escapes text for a calendar property value. */
export function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line at 75 octets, as the standard requires, without splitting a UTF-8 character. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    // Continuation lines start with a space, which counts toward their 75.
    const limit = parts.length === 0 ? 75 : 74;
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compactDate = (date: ISODate) => date.replace(/-/g, '');
const pad = (value: number) => String(value).padStart(2, '0');

/** A UTC timestamp, for DTSTAMP. */
function stamp(ms: number): string {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function rrule(task: Task): string | null {
  const rule = task.repeat;
  if (!rule) return null;
  const parts = [`FREQ=${rule.freq.toUpperCase()}`];
  if (rule.interval > 1) parts.push(`INTERVAL=${rule.interval}`);
  if (rule.freq === 'weekly' && rule.weekdays.length > 0) {
    parts.push(
      `BYDAY=${[...rule.weekdays]
        .sort()
        .map((day) => DAY_CODES[day])
        .join(',')}`,
    );
  }
  return `RRULE:${parts.join(';')}`;
}

function describe(task: Task): string {
  const lines: string[] = [];
  if (task.notes.trim()) lines.push(task.notes.trim());
  const steps = task.steps ?? [];
  if (steps.length) lines.push(steps.map((step) => `${step.done ? '☑' : '☐'} ${step.title}`).join('\n'));
  lines.push('From Daylo');
  return lines.join('\n\n');
}

/** One calendar event for a dated task, with an alarm `lead` minutes before it (or at 9 AM for all-day tasks). */
export function taskEvent(task: Task, lead: number, now = Date.now()): string[] {
  if (!task.dueDate) return [];
  const lines = ['BEGIN:VEVENT', `UID:${task.id}@daylo`, `DTSTAMP:${stamp(now)}`];
  if (task.dueTime) {
    const minutes = task.estimate ?? DEFAULT_BLOCK_MINUTES;
    // Floating local time: the event happens at this clock time wherever the device is.
    lines.push(`DTSTART:${compactDate(task.dueDate)}T${task.dueTime.replace(':', '')}00`);
    lines.push(`DURATION:PT${minutes}M`);
    lines.push(`SUMMARY:${escapeText(task.title)}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${compactDate(task.dueDate)}`);
    lines.push(`DTEND;VALUE=DATE:${compactDate(addDays(task.dueDate, 1))}`);
    lines.push(`SUMMARY:${escapeText(task.title)}`);
    lines.push('TRANSP:TRANSPARENT');
  }
  const repeat = rrule(task);
  if (repeat) lines.push(repeat);
  lines.push(`DESCRIPTION:${escapeText(describe(task))}`);
  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(task.title)}`,
    task.dueTime ? `TRIGGER:${lead > 0 ? `-PT${lead}M` : 'PT0M'}` : `TRIGGER:PT${ALL_DAY_ALERT_MINUTES}M`,
    'END:VALARM',
    'END:VEVENT',
  );
  return lines;
}

/** A whole calendar file for the given tasks. Undated, finished and deleted tasks are left out. */
export function buildCalendar(tasks: Task[], lead: number, now = Date.now()): string {
  const events = tasks
    .filter((task) => task.deletedAt === null && task.completedAt === null && task.dueDate)
    .flatMap((task) => taskEvent(task, lead, now));
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Daylo//Tasks//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Daylo',
      ...events,
      'END:VCALENDAR',
    ]
      .map(foldLine)
      .join('\r\n') + '\r\n'
  );
}

/** Saves a calendar file; phones open it straight in their calendar app. */
export function downloadCalendar(contents: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A safe file name from a task title. */
export function calendarFileName(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base || 'task'}.ics`;
}
