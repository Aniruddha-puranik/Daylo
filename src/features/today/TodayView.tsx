'use client';

import { Check } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { TaskComposer } from '@/components/tasks/TaskComposer';
import { TaskList, TaskListSkeleton } from '@/components/tasks/TaskList';
import { useTaskActions } from '@/components/tasks/useTaskActions';
import { NotebookSpot, TeaSpot } from '@/components/art/Spots';
import { EmptyState } from '@/components/ui/EmptyState';
import { PlannerDialog } from '@/features/planner/PlannerDialog';
import { formatDuration } from '@/lib/dates';
import { useHabitLogs, useHabits, useSettings, useTasks, useToday } from '@/lib/db/hooks';
import { toggleHabit } from '@/lib/db/wellbeing';
import { habitDays, isPlanned, selectToday } from '@/lib/select';
import { Glance } from './Glance';
import { thoughtFor } from './thoughts';
import { TodayRail } from './TodayRail';
import { TodayHero } from './TodayHero';
import { Welcome } from './Welcome';
import styles from './TodayView.module.css';

export function TodayView() {
  const tasks = useTasks();
  const today = useToday();
  const settings = useSettings();
  const { moveToToday } = useTaskActions();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [showDone, setShowDone] = useState(false);
  const view = useMemo(() => selectToday(tasks ?? [], today), [tasks, today]);
  const planning = params.get('plan') === '1';

  const setPlanning = (open: boolean) => router.replace(open ? `${pathname}?plan=1` : pathname, { scroll: false });
  const remaining = view.due.length + view.overdue.length;
  const summary =
    tasks === undefined
      ? ' '
      : remaining === 0
        ? view.done.length
          ? `All clear: ${view.done.length} done today.`
          : 'A clear day so far.'
        : `${remaining} to do${view.planned ? ` · ${formatDuration(view.planned)} planned` : ''}${view.done.length ? ` · ${view.done.length} done` : ''}`;

  return (
    <div className={styles.layout} data-wide>
      <div className={styles.main}>
        <TodayHero
          today={today}
          name={settings.name}
          summary={summary}
          onPlan={settings.plannerEnabled ? () => setPlanning(true) : undefined}
        />

        {!settings.onboarded && tasks !== undefined && <Welcome />}

        <div className={styles.stack}>
          {tasks !== undefined && (
            <Glance today={today} due={view.due} overdue={view.overdue.length} done={view.done} />
          )}
          <TaskComposer defaults={{ dueDate: today }} />
          <HabitStrip today={today} />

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
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void moveToToday(view.overdue)}
                    >
                      Move to today
                    </button>
                  }
                  tasks={view.overdue}
                />
              )}
              {view.due.length > 0 && (
                <TaskList
                  title={
                    <>
                      Today <span className="muted">{view.due.length}</span>
                    </>
                  }
                  tasks={view.due}
                  showDate={false}
                />
              )}
              {remaining === 0 && (
                <EmptyState
                  art={view.done.length ? <TeaSpot /> : <NotebookSpot />}
                  title={view.done.length ? 'Done for today' : 'Nothing planned yet'}
                >
                  {view.done.length
                    ? 'Everything due today is finished. Enjoy the rest of your day.'
                    : 'Add what matters today above, or let the planner suggest a schedule.'}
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
                  {showDone && <TaskList tasks={view.done} showDate={false} />}
                </div>
              )}
            </>
          )}
          <p className={styles.thought}>“{thoughtFor(today)}”</p>
        </div>
      </div>

      {tasks !== undefined && <TodayRail tasks={tasks} today={today} settings={settings} />}

      {settings.plannerEnabled && <PlannerDialog open={planning} onClose={() => setPlanning(false)} />}
    </div>
  );
}

function HabitStrip({ today }: { today: string }) {
  const habits = useHabits();
  const logs = useHabitLogs(today);
  const done = useMemo(() => habitDays(logs ?? []), [logs]);
  const planned = (habits ?? []).filter((habit) => isPlanned(habit, today));
  if (planned.length === 0) return null;
  const count = planned.filter((habit) => done.get(habit.id)?.has(today)).length;

  return (
    <section className={styles.habits} aria-label="Today's habits">
      <div className={styles.habitsHead}>
        <span className="eyebrow">Habits</span>
        <span className="eyebrow tabular">
          {count}/{planned.length}
        </span>
      </div>
      <div className={styles.habitList}>
        {planned.map((habit) => {
          const checked = Boolean(done.get(habit.id)?.has(today));
          return (
            <button
              key={habit.id}
              type="button"
              className={styles.habit}
              aria-pressed={checked}
              style={{ '--habit': `var(--${habit.color})` } as React.CSSProperties}
              onClick={() => void toggleHabit(habit.id, today)}
            >
              <span className={styles.habitCheck}>{checked && <Check aria-hidden="true" />}</span>
              {habit.name}
            </button>
          );
        })}
      </div>
    </section>
  );
}
