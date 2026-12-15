'use client';

import { useMemo } from 'react';
import { TaskComposer } from '@/components/tasks/TaskComposer';
import { TaskList, TaskListSkeleton } from '@/components/tasks/TaskList';
import { useTaskActions } from '@/components/tasks/useTaskActions';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatDay, formatLongDay, MONTH_SHORT, partsOf } from '@/lib/dates';
import { useTasks, useToday } from '@/lib/db/hooks';
import { selectUpcoming } from '@/lib/select';
import styles from './Lists.module.css';

export function UpcomingView() {
  const tasks = useTasks();
  const today = useToday();
  const { moveToToday } = useTaskActions();
  const view = useMemo(() => selectUpcoming(tasks ?? [], today, 14), [tasks, today]);
  const scheduled = view.groups.reduce((sum, group) => sum + group.tasks.length, 0) + view.later.length;

  return (
    <>
      <PageHeader eyebrow="Next two weeks" title="Upcoming">
        {tasks === undefined ? ' ' : `${scheduled} scheduled`}
      </PageHeader>
      <div className={styles.stack}>
        <TaskComposer defaults={{ dueDate: today }} placeholder="Add a task — “Dentist friday 10am”" />
        {tasks === undefined ? (
          <TaskListSkeleton />
        ) : (
          <>
            {view.overdue.length > 0 && (
              <TaskList
                title={
                  <>
                    Overdue <span className="muted">{view.overdue.length}</span>
                  </>
                }
                aside={
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void moveToToday(view.overdue)}>
                    Move to today
                  </button>
                }
                tasks={view.overdue}
              />
            )}
            {view.groups.map((group, index) => {
              // The first week is always shown, so empty days read as free time; after that only busy days.
              if (group.tasks.length === 0 && index >= 7) return null;
              const label = formatDay(group.date, today);
              const { month, day } = partsOf(group.date);
              const title = (
                <>
                  {label}{' '}
                  <span className="muted">
                    {label === 'Today' || label === 'Tomorrow'
                      ? formatLongDay(group.date)
                      : `${MONTH_SHORT[month]} ${day}`}
                  </span>
                </>
              );
              return group.tasks.length === 0 ? (
                <section key={group.date} className={styles.emptyDay}>
                  <h2>{title}</h2>
                  <span className="hint">Free</span>
                </section>
              ) : (
                <TaskList key={group.date} title={title} tasks={group.tasks} showDate={false} />
              );
            })}
            {view.later.length > 0 && <TaskList title="Later" tasks={view.later} />}
          </>
        )}
      </div>
    </>
  );
}
