'use client';

import { Plus } from 'lucide-react';
import { EmptyState } from '../../ui/EmptyState';
import { ItemMenu } from '../../ui/ItemMenu';
import { PageHeader } from '../../ui/PageHeader';
import { HabitCheck, HabitWeek } from '../HabitWeek';
import { useWorkspace } from '../WorkspaceProvider';

const HABIT_EMOJI = ['🌿', '📖', '☀️', '💧', '✍️', '🌙'];

export function HabitsView() {
  const { habits, removeHabit, week, isHabitDone, openDialog } = useWorkspace();
  const createHabit = () => openDialog({ kind: 'habit' });

  return (
    <>
      <PageHeader
        title="Habits"
        subtitle="Build a rhythm that supports the life you want."
        actions={
          <button type="button" className="button" onClick={createHabit}>
            <Plus size={14} /> New habit
          </button>
        }
      />

      <div className="grid habitsgrid">
        {habits.map((habit, index) => {
          const daysThisWeek = week.filter((day) => isHabitDone(habit, day.key)).length;
          return (
            <article className="card" key={habit}>
              <div className="card-head">
                <span className="habit-emoji" aria-hidden="true">
                  {HABIT_EMOJI[index % HABIT_EMOJI.length]}
                </span>
                <div className="toolbar">
                  <HabitCheck habit={habit} />
                  <ItemMenu
                    label={`Options for habit ${habit}`}
                    groups={[{ items: [{ label: 'Delete habit', danger: true, onSelect: () => removeHabit(habit) }] }]}
                  />
                </div>
              </div>
              <h3 className="habit-title">{habit}</h3>
              <div className="cardhint">Daily · {daysThisWeek} of 7 days this week</div>
              <HabitWeek habit={habit} className="habit-week" />
            </article>
          );
        })}
      </div>

      {!habits.length && (
        <EmptyState
          card
          title="Begin with a small ritual"
          description="Choose one habit to track on your own terms."
          action={
            <button type="button" className="button" onClick={createHabit}>
              Create a habit
            </button>
          }
        />
      )}
    </>
  );
}
