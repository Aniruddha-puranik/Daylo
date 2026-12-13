'use client';

import { ArrowRight, Focus, Plus, Sparkles } from 'lucide-react';
import { greetingFor } from '@/lib/dates';
import { ProgressBar } from '../../ui/ProgressBar';
import { HabitCheck, HabitWeek } from '../HabitWeek';
import { StatsOverview } from '../StatsOverview';
import { TaskList } from '../TaskList';
import { useWorkspace } from '../WorkspaceProvider';

const dateFormat = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' });

export function TodayView() {
  const { now, displayName, tasks, habits, stats, navigate, openDialog, setFocusTaskId } = useWorkspace();
  const openTasks = tasks.filter((task) => !task.done);
  const topPriority = openTasks.find((task) => task.priority === 'High');

  function focusOnTopPriority() {
    if (topPriority) setFocusTaskId(topPriority.id);
    navigate('Focus');
  }

  return (
    <>
      <div className="pagehead today-head">
        <div>
          <div className="subtle">{dateFormat.format(now)}</div>
          <h1 className="greeting">{greetingFor(now.getHours(), displayName)}</h1>
          <div className="subtle">A fresh day, with room for what matters.</div>
        </div>
        <button type="button" className="button" onClick={() => openDialog({ kind: 'task' })}>
          <Plus size={15} /> Add task
        </button>
      </div>

      <StatsOverview />

      <div className="grid layout2">
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="cardtitle">Your day, at a glance</h2>
              <div className="cardhint">A gentle plan for today</div>
            </div>
            <button type="button" className="button outline small" onClick={() => navigate('Tasks')}>
              See all <ArrowRight size={13} />
            </button>
          </div>

          <div className="priority">
            <div className="eyebrow">Today’s top priority</div>
            <h3>{topPriority?.title ?? 'Choose a meaningful priority'}</h3>
            <p>Start with the work that will make the biggest difference. You have time to do it well.</p>
            <button type="button" className="button lime small" onClick={focusOnTopPriority}>
              <Focus size={13} /> Focus on this
            </button>
          </div>

          <TaskList tasks={openTasks.slice(0, 3)} />
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="cardtitle">Small rituals</h2>
              <div className="cardhint">Progress over perfection</div>
            </div>
            <button type="button" className="button outline small" onClick={() => openDialog({ kind: 'habit' })}>
              <Plus size={13} /> Add habit
            </button>
          </div>

          {!habits.length && <p className="inline-empty">No habits yet. Add one small ritual to start a streak.</p>}
          {habits.map((habit) => (
            <div className="habitline" key={habit}>
              <span>{habit}</span>
              <HabitWeek habit={habit} />
              <HabitCheck habit={habit} />
            </div>
          ))}

          <div className="quote">
            <Sparkles size={14} aria-hidden="true" />
            <span>Your day doesn’t need to be perfect to be a good day. Take it one thing at a time.</span>
          </div>

          <div className="row progress-summary">
            <span className="cardhint">{stats.percent}% of tasks complete</span>
            <span className="cardhint">
              {stats.complete} of {stats.total}
            </span>
          </div>
          <ProgressBar value={stats.percent} label="Tasks complete" />
        </section>
      </div>
    </>
  );
}
