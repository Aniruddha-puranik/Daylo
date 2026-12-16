import { diffDays, todayISO, type ISODate } from '../dates';
import { nextOccurrence } from '../recurrence';
import { alive, db, newId, now } from './database';
import {
  PROJECT_COLORS,
  projectSchema,
  taskSchema,
  type Project,
  type ProjectColor,
  type Step,
  type Task,
} from './schema';

export type TaskDraft = Pick<Task, 'title'> &
  Partial<Pick<Task, 'notes' | 'steps' | 'projectId' | 'dueDate' | 'dueTime' | 'estimate' | 'priority' | 'repeat'>>;

export type TaskPatch = Partial<
  Pick<
    Task,
    'title' | 'notes' | 'steps' | 'projectId' | 'dueDate' | 'dueTime' | 'estimate' | 'priority' | 'repeat' | 'order'
  >
>;

export async function createTask(draft: TaskDraft): Promise<Task> {
  const stamp = now();
  const dueDate = draft.dueDate ?? null;
  const repeat = draft.repeat ?? null;
  const task = taskSchema.parse({
    id: newId(),
    title: draft.title,
    notes: draft.notes ?? '',
    steps: draft.steps ?? [],
    projectId: draft.projectId ?? null,
    dueDate,
    dueTime: draft.dueTime ?? null,
    estimate: draft.estimate ?? null,
    priority: draft.priority ?? 4,
    repeat,
    seriesId: repeat ? newId() : null,
    seriesAnchor: repeat ? dueDate : null,
    completedAt: null,
    order: stamp,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  });
  await db.tasks.add(task);
  return task;
}

export async function updateTask(id: string, patch: TaskPatch): Promise<void> {
  await db.transaction('rw', db.tasks, async () => {
    const current = await db.tasks.get(id);
    if (!current) return;
    const next = { ...current, ...patch, updatedAt: now() };
    // Turning repeat on starts a series anchored on the current due date.
    if (patch.repeat && !current.repeat) {
      next.seriesId = current.seriesId ?? newId();
      next.seriesAnchor = next.dueDate;
    }
    if (patch.dueDate !== undefined && next.repeat) next.seriesAnchor = patch.dueDate;
    await db.tasks.put(taskSchema.parse(next));
  });
}

/**
 * Completes a task. A repeating task also gets its next occurrence, skipping dates already in the past so a
 * daily task finished late is not followed by a pile of overdue copies.
 */
export async function completeTask(id: string, today: ISODate = todayISO()): Promise<{ nextId: string | null }> {
  return db.transaction('rw', db.tasks, async () => {
    const task = await db.tasks.get(id);
    if (!task || task.completedAt !== null) return { nextId: null };
    const stamp = now();
    await db.tasks.put({ ...task, completedAt: stamp, updatedAt: stamp });

    if (!task.repeat || !task.dueDate) return { nextId: null };
    const anchor = task.seriesAnchor ?? task.dueDate;
    let due = nextOccurrence(task.dueDate, task.repeat, anchor);
    for (let guard = 0; diffDays(today, due) < 0 && guard < 1000; guard += 1) {
      due = nextOccurrence(due, task.repeat, anchor);
    }
    const next: Task = {
      ...task,
      id: newId(),
      dueDate: due,
      // The next occurrence starts with a fresh checklist.
      steps: (task.steps ?? []).map((step) => ({ ...step, done: false })),
      completedAt: null,
      seriesId: task.seriesId ?? newId(),
      seriesAnchor: anchor,
      createdAt: stamp,
      updatedAt: stamp,
    };
    await db.tasks.add(next);
    return { nextId: next.id };
  });
}

/** Reverses `completeTask`, removing the occurrence it created. */
export async function uncompleteTask(id: string, nextId: string | null = null): Promise<void> {
  await db.transaction('rw', db.tasks, async () => {
    const stamp = now();
    await db.tasks.update(id, { completedAt: null, updatedAt: stamp });
    if (nextId) await db.tasks.update(nextId, { deletedAt: stamp, updatedAt: stamp });
  });
}

export async function deleteTask(id: string): Promise<void> {
  const stamp = now();
  await db.tasks.update(id, { deletedAt: stamp, updatedAt: stamp });
}

export async function restoreTask(id: string): Promise<void> {
  await db.tasks.update(id, { deletedAt: null, updatedAt: now() });
}

export async function rescheduleTasks(ids: string[], dueDate: ISODate | null): Promise<void> {
  const stamp = now();
  await db.transaction('rw', db.tasks, async () => {
    for (const id of ids) await db.tasks.update(id, { dueDate, updatedAt: stamp });
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Projects

// ---- steps (subtasks) ----

/** Changes a task's checklist in one transaction, so quick taps never overwrite each other. */
async function editSteps(taskId: string, change: (steps: Step[]) => Step[]): Promise<void> {
  await db.transaction('rw', db.tasks, async () => {
    const task = await db.tasks.get(taskId);
    if (!task) return;
    const steps = change(task.steps ?? []);
    await db.tasks.put(taskSchema.parse({ ...task, steps, updatedAt: now() }));
  });
}

export async function addStep(taskId: string, title: string): Promise<string | null> {
  const trimmed = title.trim().slice(0, 300);
  if (!trimmed) return null;
  const id = newId();
  await editSteps(taskId, (steps) => (steps.length >= 100 ? steps : [...steps, { id, title: trimmed, done: false }]));
  return id;
}

export const toggleStep = (taskId: string, stepId: string) =>
  editSteps(taskId, (steps) => steps.map((step) => (step.id === stepId ? { ...step, done: !step.done } : step)));

/** Renames a step; an empty title removes it. */
export const renameStep = (taskId: string, stepId: string, title: string) =>
  editSteps(taskId, (steps) =>
    title.trim()
      ? steps.map((step) => (step.id === stepId ? { ...step, title: title.trim().slice(0, 300) } : step))
      : steps.filter((step) => step.id !== stepId),
  );

export const removeStep = (taskId: string, stepId: string) =>
  editSteps(taskId, (steps) => steps.filter((step) => step.id !== stepId));

/** Moves a step up or down one place. */
export const moveStep = (taskId: string, stepId: string, by: 1 | -1) =>
  editSteps(taskId, (steps) => {
    const from = steps.findIndex((step) => step.id === stepId);
    const to = from + by;
    if (from === -1 || to < 0 || to >= steps.length) return steps;
    const next = [...steps];
    [next[from], next[to]] = [next[to]!, next[from]!];
    return next;
  });

export async function createProject(name: string, color?: ProjectColor): Promise<Project> {
  const stamp = now();
  const count = await db.projects.filter(alive).count();
  const project = projectSchema.parse({
    id: newId(),
    name,
    color: color ?? PROJECT_COLORS[count % PROJECT_COLORS.length],
    order: stamp,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  });
  await db.projects.add(project);
  return project;
}

export async function updateProject(id: string, patch: Partial<Pick<Project, 'name' | 'color' | 'order'>>) {
  const current = await db.projects.get(id);
  if (!current) return;
  await db.projects.put(projectSchema.parse({ ...current, ...patch, updatedAt: now() }));
}

/** Deletes a project with its tasks; returns the shared stamp so `restoreProject` can undo exactly this delete. */
export async function deleteProject(id: string): Promise<number> {
  const stamp = now();
  await db.transaction('rw', db.projects, db.tasks, async () => {
    await db.projects.update(id, { deletedAt: stamp, updatedAt: stamp });
    await db.tasks.where('projectId').equals(id).filter(alive).modify({ deletedAt: stamp, updatedAt: stamp });
  });
  return stamp;
}

export async function restoreProject(id: string, stamp: number): Promise<void> {
  const restored = now();
  await db.transaction('rw', db.projects, db.tasks, async () => {
    await db.projects.update(id, { deletedAt: null, updatedAt: restored });
    await db.tasks
      .where('projectId')
      .equals(id)
      .filter((task) => task.deletedAt === stamp)
      .modify({ deletedAt: null, updatedAt: restored });
  });
}

/** Finds a project by name, ignoring case, or creates it. Used by quick add's `#project`. */
export async function ensureProject(name: string): Promise<Project> {
  const wanted = name.trim().toLowerCase();
  const existing = await db.projects
    .filter((project) => alive(project) && project.name.toLowerCase() === wanted)
    .first();
  if (existing) return existing;
  const pretty = name.trim().replace(/[-_]+/g, ' ');
  return createProject(pretty.charAt(0).toUpperCase() + pretty.slice(1));
}
