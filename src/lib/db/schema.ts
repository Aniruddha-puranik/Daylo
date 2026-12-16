import { z } from 'zod';
import { isISODate, isTime } from '../dates';

/**
 * Every record carries an id, timestamps and a `deletedAt` tombstone. Deletes are soft so that undo works today
 * and a sync engine can replicate deletions later without a schema change.
 */

const isoDate = z.string().refine(isISODate, 'Expected a YYYY-MM-DD date');
const time = z.string().refine(isTime, 'Expected an HH:mm time');
const timestamp = z.number().int().nonnegative();

const base = {
  id: z.string().min(1),
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.nullable(),
};

export const repeatSchema = z.object({
  freq: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  interval: z.number().int().min(1).max(365),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7),
});

export const prioritySchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

/** One item of a task's checklist. */
export const stepSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1).max(300),
  done: z.boolean(),
});

export const taskSchema = z.object({
  ...base,
  title: z.string().trim().min(1).max(500),
  notes: z.string().max(20_000),
  /** Subtasks. Tasks saved before steps existed read as an empty list. */
  steps: z.array(stepSchema).max(100).default([]),
  projectId: z.string().nullable(),
  dueDate: isoDate.nullable(),
  dueTime: time.nullable(),
  /** Planned minutes. */
  estimate: z
    .number()
    .int()
    .min(1)
    .max(24 * 60)
    .nullable(),
  /** 1 is most urgent; 4 is "no priority". */
  priority: prioritySchema,
  repeat: repeatSchema.nullable(),
  /** Shared by every occurrence of a repeating task; the first occurrence's due date anchors monthly repeats. */
  seriesId: z.string().nullable(),
  seriesAnchor: isoDate.nullable(),
  completedAt: timestamp.nullable(),
  order: z.number(),
});

export const PROJECT_COLORS = ['sage', 'sky', 'plum', 'clay', 'amber', 'slate'] as const;
export const projectColorSchema = z.enum(PROJECT_COLORS);

export const projectSchema = z.object({
  ...base,
  name: z.string().trim().min(1).max(80),
  color: projectColorSchema,
  order: z.number(),
});

export const habitSchema = z.object({
  ...base,
  name: z.string().trim().min(1).max(80),
  color: projectColorSchema,
  /** Weekdays the habit is planned for (0 = Sunday). */
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  /** How many times a day counts as done, e.g. 8 glasses of water. 1 is a simple check-off. */
  target: z.number().int().min(1).max(50).default(1),
  /** What is being counted, e.g. "glasses". */
  unit: z.string().trim().max(24).default(''),
  archivedAt: timestamp.nullable(),
  order: z.number(),
});

export const habitLogSchema = z.object({
  ...base,
  habitId: z.string(),
  date: isoDate,
  /** Times done that day (for counted habits); a plain check-off is 1. */
  count: z.number().int().min(1).max(99).default(1),
});

/** How a day felt: one check-in per day, keyed by its date. Every part is optional. */
export const checkinSchema = z.object({
  ...base,
  date: isoDate,
  /** 1 (rough) to 5 (great). */
  mood: z.number().int().min(1).max(5).nullable(),
  /** 1 (drained) to 5 (charged). */
  energy: z.number().int().min(1).max(5).nullable(),
  note: z.string().max(2000),
});

export const sessionSchema = z.object({
  ...base,
  kind: z.enum(['focus', 'breathe', 'meditate']),
  date: isoDate,
  startedAt: timestamp,
  minutes: z
    .number()
    .min(0)
    .max(24 * 60),
  taskId: z.string().nullable(),
  label: z.string().max(200).nullable(),
});

export const settingsSchema = z.object({
  id: z.literal('settings'),
  name: z.string().max(60).default(''),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]).default(1),
  hour12: z.boolean().default(true),
  focusMinutes: z.number().int().min(5).max(120).default(25),
  shortBreakMinutes: z.number().int().min(1).max(30).default(5),
  longBreakMinutes: z.number().int().min(5).max(60).default(15),
  sounds: z.boolean().default(true),
  /** Starting a focus block goes full screen and hides everything but the timer. */
  focusFullscreen: z.boolean().default(true),
  reminders: z.boolean().default(false),
  /** Minutes before a timed task to remind. */
  reminderLead: z.number().int().min(0).max(120).default(10),
  plannerEnabled: z.boolean().default(true),
  onboarded: z.boolean().default(false),
  /** Has seen the guided tour of the app (shown once after the welcome card; can be replayed from Settings). */
  toured: z.boolean().default(false),
  /** The newest "What's new" note this person has seen or skipped (see features/today/WhatsNew). */
  seenUpdate: z.number().int().min(0).default(0),
  updatedAt: timestamp.default(0),
});

export type Task = z.infer<typeof taskSchema>;
export type Step = z.infer<typeof stepSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ProjectColor = z.infer<typeof projectColorSchema>;
export type Habit = z.infer<typeof habitSchema>;
export type HabitLog = z.infer<typeof habitLogSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Checkin = z.infer<typeof checkinSchema>;
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({ id: 'settings' });
