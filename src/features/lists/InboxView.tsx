'use client';

import { useMemo } from 'react';
import { TaskComposer } from '@/components/tasks/TaskComposer';
import { TaskList, TaskListSkeleton } from '@/components/tasks/TaskList';
import { TraySpot } from '@/components/art/Spots';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { useTasks } from '@/lib/db/hooks';
import { selectInbox } from '@/lib/select';
import styles from './Lists.module.css';

export function InboxView() {
  const tasks = useTasks();
  const inbox = useMemo(() => selectInbox(tasks ?? []), [tasks]);
  return (
    <>
      <PageHeader eyebrow="Not in a project" title="Inbox">
        {tasks === undefined ? ' ' : 'Capture first, sort later.'}
      </PageHeader>
      <div className={styles.stack}>
        <TaskComposer placeholder="Capture anything — “Book flights next month”" />
        {tasks === undefined ? (
          <TaskListSkeleton />
        ) : inbox.length ? (
          <TaskList tasks={inbox} showProject={false} />
        ) : (
          <EmptyState art={<TraySpot />} title="Inbox zero">
            Anything you add without a project lands here.
          </EmptyState>
        )}
      </div>
    </>
  );
}
