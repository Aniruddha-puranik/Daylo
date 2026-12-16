import { describe, expect, it } from 'vitest';
import type { Task } from '@/lib/db/schema';
import { buildCalendar, calendarFileName, escapeText, foldLine, taskEvent } from '@/lib/ics';

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);

function task(overrides: Partial<Task>): Task {
  return {
    id: 't1',
    title: 'Dentist',
    notes: '',
    steps: [],
    projectId: null,
    dueDate: '2026-12-18',
    dueTime: '14:30',
    estimate: 45,
    priority: 4,
    repeat: null,
    seriesId: null,
    seriesAnchor: null,
    completedAt: null,
    order: 0,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...overrides,
  };
}

describe('calendar export', () => {
  it('escapes text and folds long lines at 75 octets', () => {
    expect(escapeText('Buy milk, eggs; bread\\jam\nthen home')).toBe('Buy milk\\, eggs\\; bread\\\\jam\\nthen home');
    const folded = foldLine(`SUMMARY:${'é'.repeat(60)}`);
    for (const line of folded.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(`SUMMARY:${'é'.repeat(60)}`);
  });

  it('turns a timed task into an event with an alarm before it', () => {
    const lines = taskEvent(task({ notes: 'Bring card' }), 10, NOW);
    expect(lines).toContain('DTSTART:20261218T143000');
    expect(lines).toContain('DURATION:PT45M');
    expect(lines).toContain('TRIGGER:-PT10M');
    expect(lines).toContain('UID:t1@daylo');
    expect(lines).toContain('DTSTAMP:20261216T120000Z');
    expect(lines.find((line) => line.startsWith('DESCRIPTION:Bring card'))).toBeTruthy();
  });

  it('makes all-day events that alert at 9 AM, and keeps repeats', () => {
    const lines = taskEvent(
      task({ dueTime: null, repeat: { freq: 'weekly', interval: 2, weekdays: [5, 1] } }),
      10,
      NOW,
    );
    expect(lines).toContain('DTSTART;VALUE=DATE:20261218');
    expect(lines).toContain('DTEND;VALUE=DATE:20261219');
    expect(lines).toContain('TRIGGER:PT540M');
    expect(lines).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR');
  });

  it('leaves out undated, finished and deleted tasks', () => {
    const file = buildCalendar(
      [
        task({ id: 'keep' }),
        task({ id: 'undated', dueDate: null, dueTime: null }),
        task({ id: 'done', completedAt: 1 }),
        task({ id: 'gone', deletedAt: 1 }),
      ],
      0,
      NOW,
    );
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(file).toContain('UID:keep@daylo');
    expect(file).toContain('TRIGGER:PT0M');
    expect(file.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('makes safe file names', () => {
    expect(calendarFileName('Call Sam / Q4 plan!')).toBe('call-sam-q4-plan.ics');
    expect(calendarFileName('日本')).toBe('task.ics');
  });
});
