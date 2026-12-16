import { z } from 'zod';
import { formatDuration, isISODate, isTime, minutesOfDay, timeFromMinutes } from './dates';

/** Shared by the planner dialog and `/api/plan`, so the two can never disagree about the shape of a plan. */

const time = z.string().refine(isTime, 'Expected HH:mm');

export const planTaskSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().min(1).max(200),
  priority: z.number().int().min(1).max(4),
  estimate: z.number().int().min(1).max(600).nullable(),
  dueTime: time.nullable(),
  overdue: z.boolean(),
});

export const planRequestSchema = z.object({
  date: z.string().refine(isISODate),
  now: time,
  until: time,
  note: z.string().max(500).default(''),
  tasks: z.array(planTaskSchema).max(40),
});

export const planBlockSchema = z.object({
  taskId: z.string().max(64).nullable(),
  title: z.string().trim().min(1).max(200),
  start: time,
  minutes: z.number().int().min(5).max(240),
});

export const planSchema = z.object({
  summary: z.string().max(600),
  blocks: z.array(planBlockSchema).max(24),
});

export type PlanTask = z.infer<typeof planTaskSchema>;
export type PlanRequest = z.infer<typeof planRequestSchema>;
export type PlanBlock = z.infer<typeof planBlockSchema>;
export type Plan = z.infer<typeof planSchema> & { source: 'ai' | 'local'; unplaced: string[] };

export const DEFAULT_ESTIMATE = 30;
const BREAK_AFTER = 90;
const BREAK_MINUTES = 10;

const roundUp = (minutes: number, step = 15) => Math.ceil(minutes / step) * step;

/**
 * A plan made on the device: timed tasks stay where they are, everything else fills the gaps between now and
 * `until` by urgency (overdue first, then priority), with a short break after every 90 minutes of work.
 */
export function localPlan(request: PlanRequest): Plan {
  const start = roundUp(minutesOfDay(request.now));
  const end = minutesOfDay(request.until);
  const fixed = request.tasks
    .filter((task) => task.dueTime !== null && minutesOfDay(task.dueTime) >= start)
    .map((task) => ({
      task,
      from: minutesOfDay(task.dueTime!),
      to: minutesOfDay(task.dueTime!) + (task.estimate ?? DEFAULT_ESTIMATE),
    }))
    .sort((a, b) => a.from - b.from);
  const flexible = request.tasks
    .filter((task) => task.dueTime === null || minutesOfDay(task.dueTime) < start)
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.priority - b.priority);

  const blocks: PlanBlock[] = fixed.map(({ task, from, to }) => ({
    taskId: task.id,
    title: task.title,
    start: task.dueTime!,
    minutes: Math.min(240, to - from),
  }));
  const unplaced: string[] = [];
  let cursor = start;
  let sinceBreak = 0;

  for (const task of flexible) {
    const length = Math.min(240, task.estimate ?? DEFAULT_ESTIMATE);
    let at = cursor;
    if (sinceBreak + length > BREAK_AFTER && sinceBreak > 0) {
      at += BREAK_MINUTES;
      sinceBreak = 0;
    }
    // Step past any fixed block this one would overlap.
    for (const block of fixed) {
      if (at < block.to && at + length > block.from) at = block.to;
    }
    if (at + length > end) {
      unplaced.push(task.title);
      continue;
    }
    blocks.push({ taskId: task.id, title: task.title, start: timeFromMinutes(at), minutes: length });
    cursor = at + length;
    sinceBreak += length;
  }

  blocks.sort((a, b) => minutesOfDay(a.start) - minutesOfDay(b.start));
  const planned = blocks.reduce((sum, block) => sum + block.minutes, 0);
  const work = `${blocks.length} ${blocks.length === 1 ? 'block' : 'blocks'}, ${formatDuration(planned)} of work`;
  const summary =
    blocks.length === 0
      ? 'Nothing fits before then. Try a later end time or fewer tasks.'
      : unplaced.length
        ? `${work}. ${unplaced.length} left for another day.`
        : planned > BREAK_AFTER
          ? `${work}, with short breaks in between.`
          : `${work}.`;
  return { summary, blocks, source: 'local', unplaced };
}

/** Keeps an AI plan honest: only known task ids, only times inside the window, no overlaps, in order. */
export function sanitizePlan(raw: z.infer<typeof planSchema>, request: PlanRequest): Plan {
  const ids = new Set(request.tasks.map((task) => task.id));
  const from = minutesOfDay(request.now) - 15;
  const to = minutesOfDay(request.until);
  const seen = new Set<string>();
  const blocks = raw.blocks
    .map((block) => ({ ...block, taskId: block.taskId && ids.has(block.taskId) ? block.taskId : null }))
    .filter((block) => {
      const start = minutesOfDay(block.start);
      if (start < from || start + block.minutes > to + 15) return false;
      if (block.taskId) {
        if (seen.has(block.taskId)) return false;
        seen.add(block.taskId);
      }
      return true;
    })
    .sort((a, b) => minutesOfDay(a.start) - minutesOfDay(b.start))
    // Models sometimes overlap blocks: slide each one to just after the block before it, or drop it if it no
    // longer fits before the end of the window.
    .reduce<typeof raw.blocks>((kept, block) => {
      const previous = kept.at(-1);
      const free = previous ? minutesOfDay(previous.start) + previous.minutes : -Infinity;
      const start = Math.max(minutesOfDay(block.start), free);
      if (start + block.minutes > to + 15) return kept;
      kept.push(start === minutesOfDay(block.start) ? block : { ...block, start: timeFromMinutes(start) });
      return kept;
    }, []);
  const placed = new Set(blocks.map((block) => block.taskId));
  return {
    summary: raw.summary,
    blocks,
    source: 'ai',
    unplaced: request.tasks.filter((task) => !placed.has(task.id)).map((task) => task.title),
  };
}
