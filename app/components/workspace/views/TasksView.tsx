'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import { filterTasks, sortByPriority } from '@/lib/productivity';
import { ItemMenu } from '../../ui/ItemMenu';
import { PageHeader } from '../../ui/PageHeader';
import { StatCard } from '../StatsOverview';
import { TaskList } from '../TaskList';
import { useWorkspace } from '../WorkspaceProvider';

export function TasksView() {
  const { tasks, setTasks, stats, openDialog } = useWorkspace();
  const [query, setQuery] = useState('');
  const [sortByPriorityEnabled, setSortByPriorityEnabled] = useState(false);

  const matching = filterTasks(tasks, query);
  const visible = sortByPriorityEnabled ? sortByPriority(matching) : matching;

  return (
    <>
      <PageHeader
        title="Tasks"
        subtitle="Keep the important things within reach."
        actions={
          <div className="toolbar">
            <input
              className="search"
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button type="button" className="button" onClick={() => openDialog({ kind: 'task' })}>
              <Plus size={14} /> New task
            </button>
          </div>
        }
      />

      <div className="grid stats">
        <StatCard label="Open">{stats.total - stats.complete}</StatCard>
        <StatCard label="Completed">{stats.complete}</StatCard>
        <StatCard label="High priority">{stats.highPriority}</StatCard>
        <StatCard label="Completion">{stats.percent}%</StatCard>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="cardtitle">All tasks</h2>
            <div className="cardhint">Your personal task list, saved on this device.</div>
          </div>
          <ItemMenu
            label="Task list options"
            menuLabel="Task list"
            groups={[
              {
                heading: 'Task list',
                items: [
                  {
                    label: sortByPriorityEnabled ? 'Sort by date added' : 'Sort by priority',
                    onSelect: () => setSortByPriorityEnabled((value) => !value),
                  },
                  {
                    label: 'Clear completed',
                    onSelect: () => setTasks((current) => current.filter((task) => !task.done)),
                  },
                ],
              },
            ]}
          />
        </div>
        <TaskList tasks={visible} />
      </section>
    </>
  );
}
