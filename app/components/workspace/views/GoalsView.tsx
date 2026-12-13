'use client';

import { ArrowRight, Plus } from 'lucide-react';
import { PRIORITIES, addGoalProgress } from '@/lib/productivity';
import { EmptyState } from '../../ui/EmptyState';
import { ItemMenu } from '../../ui/ItemMenu';
import { PageHeader } from '../../ui/PageHeader';
import { ProgressBar } from '../../ui/ProgressBar';
import { useWorkspace } from '../WorkspaceProvider';

export function GoalsView() {
  const { goals, setGoals, openDialog } = useWorkspace();
  const createGoal = () => openDialog({ kind: 'goal' });

  return (
    <>
      <PageHeader
        title="Goals"
        subtitle="Small steps add up to meaningful progress."
        actions={
          <button type="button" className="button" onClick={createGoal}>
            <Plus size={14} /> New goal
          </button>
        }
      />

      <div className="grid goalgrid">
        {goals.map((goal) => {
          const priority = goal.priority ?? 'Medium';
          const complete = goal.progress >= 100;
          return (
            <article className="card goalcard" key={goal.id}>
              <div className="card-head">
                <div className="pill-group">
                  <span className={`pill ${complete ? 'pill-success' : ''}`}>
                    {complete ? 'Achieved' : 'In progress'}
                  </span>
                  <span className={`pill ${priority === 'High' ? 'high' : ''}`}>{priority} priority</span>
                </div>
                <ItemMenu
                  label={`Options for goal ${goal.title}`}
                  menuLabel={`Goal options for ${goal.title}`}
                  groups={[
                    {
                      heading: 'Priority',
                      items: PRIORITIES.map((level) => ({
                        label: level,
                        checked: priority === level,
                        onSelect: () =>
                          setGoals((current) =>
                            current.map((item) => (item.id === goal.id ? { ...item, priority: level } : item)),
                          ),
                      })),
                    },
                    {
                      items: [
                        {
                          label: 'Delete goal',
                          danger: true,
                          onSelect: () => setGoals((current) => current.filter((item) => item.id !== goal.id)),
                        },
                      ],
                    },
                  ]}
                />
              </div>

              <h3 className="goal-title">{goal.title}</h3>
              <div className="subtle">{goal.detail}</div>

              <div className="goalstat">
                <span>Progress</span>
                <span>{goal.progress}%</span>
              </div>
              <ProgressBar value={goal.progress} label={`${goal.title} progress`} />
              <div className="goalstat">
                <span>Target date</span>
                <span>{goal.date}</span>
              </div>

              <button
                type="button"
                className="button outline small goal-log"
                disabled={complete}
                onClick={() => setGoals((current) => addGoalProgress(current, goal.id))}
              >
                Log progress <ArrowRight size={13} />
              </button>
            </article>
          );
        })}
      </div>

      {!goals.length && (
        <EmptyState
          card
          title="What would you like to work toward?"
          action={
            <button type="button" className="button" onClick={createGoal}>
              Create a goal
            </button>
          }
        />
      )}
    </>
  );
}
