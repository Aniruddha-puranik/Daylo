'use client';

import { AnimatePresence } from 'motion/react';
import { useMemo } from 'react';
import { useProjects, useSettings, useToday } from '@/lib/db/hooks';
import type { Task } from '@/lib/db/schema';
import { TaskRow } from './TaskRow';
import styles from './TaskList.module.css';

export function TaskList({
  tasks,
  title,
  aside,
  showDate = true,
  showProject = true,
}: {
  tasks: Task[];
  title?: React.ReactNode;
  aside?: React.ReactNode;
  showDate?: boolean;
  showProject?: boolean;
}) {
  const projects = useProjects();
  const today = useToday();
  const { hour12 } = useSettings();
  const byId = useMemo(() => new Map((projects ?? []).map((project) => [project.id, project])), [projects]);

  return (
    <section className={styles.section}>
      {title && (
        <header className={styles.header}>
          <h2 className={styles.title}>{title}</h2>
          {aside}
        </header>
      )}
      <ul className={styles.list}>
        {/* Rows already on screen do not animate in; added and finished ones do. */}
        <AnimatePresence initial={false}>
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              project={task.projectId ? byId.get(task.projectId) : undefined}
              today={today}
              hour12={hour12}
              showDate={showDate}
              showProject={showProject}
            />
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

export function TaskListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className={styles.skeleton} aria-busy="true" aria-label="Loading tasks">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={styles.skeletonRow}>
          <span className="skeleton" style={{ width: 22, height: 22, borderRadius: '50%' }} />
          <span className="skeleton" style={{ height: 14, width: `${70 - index * 9}%` }} />
        </div>
      ))}
    </div>
  );
}
