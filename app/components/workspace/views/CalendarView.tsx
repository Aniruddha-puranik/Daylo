'use client';

import { useState } from 'react';
import { PageHeader } from '../../ui/PageHeader';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { useWorkspace } from '../WorkspaceProvider';

type CalendarMode = 'Day' | 'Week';

const MODES = ['Day', 'Week'] as const;
const weekdayFormat = new Intl.DateTimeFormat('en', { weekday: 'short' });
const monthFormat = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' });
const UPCOMING_LIMIT = 3;

export function CalendarView() {
  const { now, week, todayKey, tasks } = useWorkspace();
  const [mode, setMode] = useState<CalendarMode>('Week');

  const days = mode === 'Day' ? week.filter((day) => day.key === todayKey) : week;
  const todaysTasks = tasks.filter((task) => !task.done).slice(0, UPCOMING_LIMIT);

  return (
    <>
      <PageHeader title="Calendar" subtitle="Your task plan for the week · External calendars aren’t connected." />

      <section className="card">
        <div className="card-head">
          <h2 className="cardtitle">{monthFormat.format(now)}</h2>
          <SegmentedControl label="Calendar view" options={MODES} value={mode} onChange={setMode} />
        </div>

        <div className={mode === 'Day' ? 'calendar day-view' : 'calendar'}>
          {days.map((day) => {
            const isToday = day.key === todayKey;
            return (
              <div className={`day ${isToday ? 'today' : ''}`} key={day.key}>
                <div className="day-head">
                  <span className="day-name">{weekdayFormat.format(day.date)}</span>
                  <span className="day-number">{day.date.getDate()}</span>
                </div>
                {isToday &&
                  todaysTasks.map((task) => (
                    <span className="event" key={task.id}>
                      {task.title}
                    </span>
                  ))}
                {isToday && !todaysTasks.length && <span className="day-empty">Nothing planned</span>}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
