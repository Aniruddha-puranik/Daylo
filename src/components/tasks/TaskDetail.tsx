'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarPlus, Timer, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Segmented } from '@/components/ui/Segmented';
import { addDays, startOfWeek } from '@/lib/dates';
import { db } from '@/lib/db/database';
import { useProjects, useSettings, useToday } from '@/lib/db/hooks';
import type { Task } from '@/lib/db/schema';
import { updateTask, type TaskPatch } from '@/lib/db/tasks';
import { buildCalendar, calendarFileName, downloadCalendar } from '@/lib/ics';
import { describeRepeat, REPEAT_PRESETS } from '@/lib/recurrence';
import { TaskSteps } from './TaskSteps';
import { useTaskActions } from './useTaskActions';
import styles from './TaskDetail.module.css';

const ESTIMATES = [5, 10, 15, 25, 30, 45, 60, 90, 120, 180];

export function TaskDetail({ taskId, onClose }: { taskId: string | null; onClose: () => void }) {
  const task = useLiveQuery(() => (taskId ? db.tasks.get(taskId) : undefined), [taskId]);
  const visible = Boolean(taskId && task && task.deletedAt === null);
  // Keep showing the last task while the panel slides away after closing.
  const [shown, setShown] = useState(task);
  if (task && task !== shown) setShown(task);
  return (
    <Dialog open={visible} onClose={onClose} title="Task" hideTitle variant="panel">
      {shown && <TaskForm key={shown.id} task={shown} onClose={onClose} />}
    </Dialog>
  );
}

function TaskForm({ task, onClose }: { task: Task; onClose: () => void }) {
  const projects = useProjects();
  const today = useToday();
  const { weekStartsOn, reminderLead } = useSettings();
  const router = useRouter();
  const { complete, reopen, remove } = useTaskActions();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [saved, setSaved] = useState({ title: task.title, notes: task.notes });

  // Keep local drafts in step when the task changes elsewhere (another tab, undo).
  if (saved.title !== task.title || saved.notes !== task.notes) {
    setSaved({ title: task.title, notes: task.notes });
    if (saved.title !== task.title) setTitle(task.title);
    if (saved.notes !== task.notes) setNotes(task.notes);
  }

  const save = (patch: TaskPatch) => void updateTask(task.id, patch);
  const saveTitle = () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== task.title) save({ title: trimmed });
    else setTitle(task.title);
  };
  const done = task.completedAt !== null;
  const repeatKey = task.repeat ? JSON.stringify(task.repeat) : '';
  const presetKeys = REPEAT_PRESETS.map((preset) => JSON.stringify(preset.rule));

  const quickDates = [
    { label: 'Today', value: today },
    { label: 'Tomorrow', value: addDays(today, 1) },
    { label: 'Next week', value: addDays(startOfWeek(today, weekStartsOn), 7) },
    { label: 'No date', value: null },
  ];

  return (
    <div className={styles.form}>
      <div className={styles.titleRow}>
        <button
          type="button"
          className={`${styles.check} ${done ? styles.checked : ''}`}
          onClick={() => {
            if (done) void reopen(task);
            else {
              void complete(task);
              onClose();
            }
          }}
          aria-label={done ? 'Mark as not done' : 'Complete task'}
          aria-pressed={done}
        />
        <textarea
          className={styles.title}
          value={title}
          rows={1}
          aria-label="Title"
          maxLength={500}
          onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
          onBlur={saveTitle}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
      </div>

      <div className={styles.grid}>
        <div className="field">
          <span>Date</span>
          <div className={styles.quick}>
            {quickDates.map((option) => (
              <button
                key={option.label}
                type="button"
                className={`chip ${styles.quickChip}`}
                aria-pressed={task.dueDate === option.value}
                onClick={() =>
                  save({ dueDate: option.value, ...(option.value ? {} : { dueTime: null, repeat: null }) })
                }
              >
                {option.label}
              </button>
            ))}
          </div>
          <input
            type="date"
            className="input"
            value={task.dueDate ?? ''}
            onChange={(event) => save({ dueDate: event.target.value || null })}
            aria-label="Due date"
          />
        </div>

        <label className="field">
          <span>Time</span>
          <input
            type="time"
            className="input"
            value={task.dueTime ?? ''}
            onChange={(event) =>
              save({ dueTime: event.target.value || null, ...(task.dueDate ? {} : { dueDate: today }) })
            }
          />
        </label>

        <label className="field">
          <span>Repeat</span>
          <select
            className="select"
            value={repeatKey}
            onChange={(event) => {
              const rule = event.target.value ? JSON.parse(event.target.value) : null;
              save({ repeat: rule, ...(rule && !task.dueDate ? { dueDate: today } : {}) });
            }}
          >
            <option value="">Does not repeat</option>
            {task.repeat && !presetKeys.includes(repeatKey) && (
              <option value={repeatKey}>{describeRepeat(task.repeat)}</option>
            )}
            {REPEAT_PRESETS.map((preset) => (
              <option key={preset.label} value={JSON.stringify(preset.rule)}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Project</span>
          <select
            className="select"
            value={task.projectId ?? ''}
            onChange={(event) => save({ projectId: event.target.value || null })}
          >
            <option value="">Inbox</option>
            {projects?.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Time needed</span>
          <select
            className="select"
            value={task.estimate ?? ''}
            onChange={(event) => save({ estimate: event.target.value ? Number(event.target.value) : null })}
          >
            <option value="">Not set</option>
            {[...new Set([...ESTIMATES, ...(task.estimate ? [task.estimate] : [])])]
              .sort((a, b) => a - b)
              .map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes < 60 ? `${minutes} min` : `${minutes / 60} h`}
                </option>
              ))}
          </select>
        </label>

        <div className="field">
          <span>Priority</span>
          <Segmented
            label="Priority"
            value={String(task.priority)}
            onChange={(value) => save({ priority: Number(value) as Task['priority'] })}
            options={[
              { value: '1', label: 'P1' },
              { value: '2', label: 'P2' },
              { value: '3', label: 'P3' },
              { value: '4', label: 'None' },
            ]}
          />
        </div>
      </div>

      <TaskSteps task={task} />

      <label className="field">
        <span>Notes</span>
        <textarea
          className="textarea"
          value={notes}
          placeholder="Details, links, anything to remember…"
          maxLength={20_000}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={() => notes !== task.notes && save({ notes })}
        />
      </label>

      <div className={styles.actions}>
        <button
          type="button"
          className="btn"
          onClick={() => {
            onClose();
            router.push(`/focus?task=${task.id}`);
          }}
          disabled={done}
        >
          <Timer aria-hidden="true" /> Focus on this
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => downloadCalendar(buildCalendar([task], reminderLead), calendarFileName(task.title))}
          disabled={done || !task.dueDate}
          title={task.dueDate ? 'Your calendar app will remind you, even when Daylo is closed' : 'Give it a date first'}
        >
          <CalendarPlus aria-hidden="true" /> Add to calendar
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-danger"
          onClick={() => {
            onClose();
            void remove(task);
          }}
        >
          <Trash2 aria-hidden="true" /> Delete
        </button>
      </div>
    </div>
  );
}
