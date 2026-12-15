'use client';

import { useCallback } from 'react';
import { useToast } from '@/components/ui/Toast';
import { formatDay, todayISO, type ISODate } from '@/lib/dates';
import { useSettings } from '@/lib/db/hooks';
import type { Task } from '@/lib/db/schema';
import {
  completeTask,
  createTask,
  deleteTask,
  ensureProject,
  restoreTask,
  uncompleteTask,
  updateTask,
} from '@/lib/db/tasks';
import type { ParsedTask } from '@/lib/quick-add';
import { playTick } from '@/lib/sound';

export type TaskDefaults = { dueDate?: ISODate | null; projectId?: string | null };

/** Task mutations with the feedback that goes with them: sounds, toasts and undo. */
export function useTaskActions() {
  const toast = useToast();
  const { sounds } = useSettings();

  const complete = useCallback(
    async (task: Task) => {
      const { nextId } = await completeTask(task.id);
      if (sounds) playTick();
      toast.show(nextId ? 'Done. The next one is scheduled.' : 'Task completed', {
        label: 'Undo',
        run: () => void uncompleteTask(task.id, nextId),
      });
    },
    [sounds, toast],
  );

  const reopen = useCallback((task: Task) => uncompleteTask(task.id), []);

  const remove = useCallback(
    async (task: Task) => {
      await deleteTask(task.id);
      toast.show('Task deleted', { label: 'Undo', run: () => void restoreTask(task.id) });
    },
    [toast],
  );

  const create = useCallback(
    async (parsed: ParsedTask, defaults: TaskDefaults = {}) => {
      const project = parsed.projectName ? await ensureProject(parsed.projectName) : null;
      const task = await createTask({
        title: parsed.title,
        dueDate: parsed.dueDate ?? defaults.dueDate ?? null,
        dueTime: parsed.dueTime,
        repeat: parsed.repeat,
        priority: parsed.priority ?? 4,
        estimate: parsed.estimate,
        projectId: project?.id ?? defaults.projectId ?? null,
      });
      const where = task.dueDate ? formatDay(task.dueDate, todayISO()) : project ? project.name : 'Inbox';
      toast.show(`Added to ${where}`, { label: 'Undo', run: () => void deleteTask(task.id) });
      return task;
    },
    [toast],
  );

  const moveToToday = useCallback(
    (tasks: Task[]) => Promise.all(tasks.map((task) => updateTask(task.id, { dueDate: todayISO() }))),
    [],
  );

  return { complete, reopen, remove, create, moveToToday };
}
