'use client';

import { Check, Clock, FileText, ListChecks, Repeat } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { formatDay, formatDuration, formatTime } from '@/lib/dates';
import type { Project, Task } from '@/lib/db/schema';
import { describeRepeat } from '@/lib/recurrence';
import { useTaskDetail } from './TaskDetailProvider';
import { useTaskActions } from './useTaskActions';
import styles from './TaskRow.module.css';

type TaskRowProps = {
  task: Task;
  project?: Project;
  today: string;
  hour12: boolean;
  /** Hide the date when the list is already grouped by day. */
  showDate?: boolean;
  showProject?: boolean;
};

export function TaskRow({ task, project, today, hour12, showDate = true, showProject = true }: TaskRowProps) {
  const { complete, reopen } = useTaskActions();
  const detail = useTaskDetail();
  const [leaving, setLeaving] = useState(false);
  const done = task.completedAt !== null;
  const overdue = !done && task.dueDate !== null && task.dueDate < today;
  const steps = task.steps ?? [];
  const stepsDone = steps.filter((step) => step.done).length;

  function toggle() {
    if (done) {
      void reopen(task);
      return;
    }
    // Let the check animation play before the row leaves the list.
    setLeaving(true);
    window.setTimeout(() => void complete(task), 260);
  }

  const meta = [
    showDate && task.dueDate && (
      <span key="date" className={overdue ? styles.overdue : undefined}>
        {formatDay(task.dueDate, today)}
      </span>
    ),
    task.dueTime && (
      <span key="time" className={styles.withIcon}>
        <Clock aria-hidden="true" />
        {formatTime(task.dueTime, hour12)}
      </span>
    ),
    task.repeat && (
      <span key="repeat" className={styles.withIcon} title={describeRepeat(task.repeat)}>
        <Repeat aria-hidden="true" />
        <span className={styles.repeatLabel}>{describeRepeat(task.repeat)}</span>
      </span>
    ),
    task.estimate && <span key="estimate">{formatDuration(task.estimate)}</span>,
    steps.length > 0 && (
      <span
        key="steps"
        className={`${styles.withIcon} ${stepsDone === steps.length ? styles.stepsDone : ''}`}
        aria-label={`${stepsDone} of ${steps.length} steps done`}
      >
        <ListChecks aria-hidden="true" />
        <span className="tabular" aria-hidden="true">
          {stepsDone}/{steps.length}
        </span>
      </span>
    ),
    task.notes && (
      <span key="notes" className={styles.withIcon} aria-label="Has notes">
        <FileText aria-hidden="true" />
      </span>
    ),
  ].filter(Boolean);

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } }}
      transition={{ type: 'spring', stiffness: 420, damping: 38 }}
      className={`${styles.row} ${done ? styles.done : ''} ${leaving ? styles.leaving : ''}`}
    >
      <button
        type="button"
        className={`${styles.check} ${styles[`p${task.priority}`]}`}
        onClick={toggle}
        aria-label={done ? `Mark “${task.title}” as not done` : `Complete “${task.title}”`}
        aria-pressed={done || leaving}
      >
        <Check aria-hidden="true" />
      </button>
      <button type="button" className={styles.body} onClick={() => detail.open(task.id)}>
        <span className={styles.title}>{task.title}</span>
        {(meta.length > 0 || (showProject && project)) && (
          <span className={styles.meta}>
            {meta}
            {showProject && project && (
              <span className={styles.project}>
                <span className="dot" style={{ '--dot': `var(--${project.color})` } as React.CSSProperties} />
                {project.name}
              </span>
            )}
          </span>
        )}
      </button>
    </motion.li>
  );
}
