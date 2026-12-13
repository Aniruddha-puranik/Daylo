'use client';

import { Check, Clock3, ListTodo } from 'lucide-react';
import { PRIORITIES, deleteTask, toggleTask, type Task } from '@/lib/productivity';
import { EmptyState } from '../ui/EmptyState';
import { ItemMenu } from '../ui/ItemMenu';
import { useWorkspace } from './WorkspaceProvider';

export function TaskList({ tasks }: { tasks: Task[] }) {
  const { setTasks } = useWorkspace();

  if (!tasks.length) {
    return (
      <EmptyState
        icon={<ListTodo size={24} />}
        title="Nothing here yet"
        description="Make a little space by adding a task."
      />
    );
  }

  return (
    <div className="tasklist">
      {tasks.map((task) => (
        <div className="taskrow" key={task.id}>
          <button
            type="button"
            className={`check ${task.done ? 'done' : ''}`}
            aria-label={task.done ? 'Mark incomplete' : 'Complete task'}
            onClick={() => setTasks((current) => toggleTask(current, task.id))}
          >
            {task.done && <Check size={12} />}
          </button>
          <div className={`taskcopy ${task.done ? 'done' : ''}`}>
            <span className="task-title">{task.title}</span>
            <div className="taskmeta">
              <Clock3 size={11} className="inline-icon" aria-hidden="true" /> {task.due} · {task.list}
            </div>
          </div>
          <span className={`pill ${task.priority === 'High' ? 'high' : ''}`}>{task.priority}</span>
          <ItemMenu
            label={`Options for ${task.title}`}
            menuLabel={`Task options for ${task.title}`}
            groups={[
              {
                heading: 'Priority',
                items: PRIORITIES.map((level) => ({
                  label: level,
                  checked: task.priority === level,
                  onSelect: () =>
                    setTasks((current) =>
                      current.map((item) => (item.id === task.id ? { ...item, priority: level } : item)),
                    ),
                })),
              },
              {
                items: [
                  {
                    label: 'Delete task',
                    danger: true,
                    onSelect: () => setTasks((current) => deleteTask(current, task.id)),
                  },
                ],
              },
            ]}
          />
        </div>
      ))}
    </div>
  );
}
