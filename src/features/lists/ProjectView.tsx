'use client';

import { Check, FolderOpen, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ProjectDialog } from '@/components/projects/ProjectDialog';
import { TaskComposer } from '@/components/tasks/TaskComposer';
import { TaskList, TaskListSkeleton } from '@/components/tasks/TaskList';
import { Dialog } from '@/components/ui/Dialog';
import { SproutSpot } from '@/components/art/Spots';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { useProjects, useTasks } from '@/lib/db/hooks';
import { deleteProject, restoreProject } from '@/lib/db/tasks';
import { selectProject } from '@/lib/select';
import styles from './Lists.module.css';

export function ProjectView({ id }: { id: string }) {
  const projects = useProjects();
  const tasks = useTasks();
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const project = projects?.find((item) => item.id === id);
  const view = useMemo(() => selectProject(tasks ?? [], id), [tasks, id]);

  if (projects !== undefined && !project) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="Project not found"
        action={
          <button type="button" className="btn" onClick={() => router.push('/')}>
            Go to Today
          </button>
        }
      >
        It may have been deleted.
      </EmptyState>
    );
  }

  async function remove() {
    if (!project) return;
    const stamp = await deleteProject(project.id);
    setConfirming(false);
    router.push('/');
    toast.show(`Deleted “${project.name}”`, { label: 'Undo', run: () => void restoreProject(project.id, stamp) });
  }

  return (
    <>
      <PageHeader
        eyebrow={
          project && (
            <span className={styles.projectEyebrow}>
              <span className="dot" style={{ '--dot': `var(--${project.color})` } as React.CSSProperties} /> Project
            </span>
          )
        }
        title={project?.name ?? ' '}
        actions={
          project && (
            <>
              <button type="button" className="btn btn-icon" onClick={() => setEditing(true)} aria-label="Edit project">
                <Pencil aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-icon btn-danger"
                onClick={() => setConfirming(true)}
                aria-label="Delete project"
              >
                <Trash2 aria-hidden="true" />
              </button>
            </>
          )
        }
      >
        {tasks === undefined ? ' ' : `${view.open.length} open · ${view.done.length} done`}
      </PageHeader>

      <div className={styles.stack}>
        <TaskComposer defaults={{ projectId: id }} placeholder={`Add to ${project?.name ?? 'project'}`} />
        {tasks === undefined ? (
          <TaskListSkeleton />
        ) : view.open.length ? (
          <TaskList tasks={view.open} showProject={false} />
        ) : (
          <EmptyState art={<SproutSpot />} title="Nothing open here">
            Add the next step above.
          </EmptyState>
        )}
        {view.done.length > 0 && (
          <div className={styles.done}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowDone((value) => !value)}
              aria-expanded={showDone}
            >
              <Check aria-hidden="true" /> {showDone ? 'Hide' : 'Show'} {view.done.length} completed
            </button>
            {showDone && <TaskList tasks={view.done} showProject={false} />}
          </div>
        )}
      </div>

      <ProjectDialog open={editing} onClose={() => setEditing(false)} project={project} />
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Delete “${project?.name ?? ''}”?`}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void remove()}>
              Delete project
            </button>
          </>
        }
      >
        <p className="muted">
          This deletes the project and its {view.open.length + view.done.length} tasks. You can undo it right after.
        </p>
      </Dialog>
    </>
  );
}
