'use client';

import { formatMinutes } from '@/lib/dates';
import { PageHeader } from '../../ui/PageHeader';
import { StatsOverview } from '../StatsOverview';
import { useWorkspace } from '../WorkspaceProvider';

const CHART_HEIGHT = 150;
const MIN_BAR_HEIGHT = 6;
const weekdayFormat = new Intl.DateTimeFormat('en', { weekday: 'short' });
const longWeekdayFormat = new Intl.DateTimeFormat('en', { weekday: 'long' });

export function InsightsView() {
  const { week, habitLog, habits, todayKey, focusSessions, goals } = useWorkspace();

  const weekKeys = new Set(week.map((day) => day.key));
  const counts = week.map((day) => habitLog[day.key]?.length ?? 0);
  const busiest = Math.max(1, ...counts);
  const totalCheckIns = counts.reduce((sum, count) => sum + count, 0);
  const bestDayIndex = counts.indexOf(Math.max(...counts));

  const focusThisWeek = focusSessions
    .filter((session) => weekKeys.has(session.date))
    .reduce((sum, session) => sum + session.minutes, 0);

  const habitTotals = habits.map((habit) => ({
    habit,
    days: week.filter((day) => habitLog[day.key]?.includes(habit)).length,
  }));
  const strongestHabit = habitTotals.sort((a, b) => b.days - a.days)[0];
  const leadingGoal = [...goals].sort((a, b) => b.progress - a.progress)[0];

  const summary = [
    { label: 'Focus this week', value: formatMinutes(focusThisWeek) },
    { label: 'Habit check-ins', value: String(totalCheckIns) },
    {
      label: 'Best day',
      value: totalCheckIns ? longWeekdayFormat.format(week[bestDayIndex].date) : '—',
    },
    {
      label: 'Most consistent habit',
      value: strongestHabit?.days ? `${strongestHabit.habit} · ${strongestHabit.days}/7` : '—',
    },
    { label: 'Closest goal', value: leadingGoal ? `${leadingGoal.title} · ${leadingGoal.progress}%` : '—' },
  ];

  return (
    <>
      <PageHeader title="Insights" subtitle="Notice what’s working, and make more room for it." />

      <StatsOverview />

      <div className="grid layout2">
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="cardtitle">Your week</h2>
              <p className="cardhint">Habit check-ins per day</p>
            </div>
          </div>
          <div className="weekchart" role="img" aria-label={`Habit check-ins this week: ${counts.join(', ')}`}>
            {week.map((day, index) => {
              const count = counts[index];
              const height = count ? Math.max(MIN_BAR_HEIGHT, Math.round((count / busiest) * CHART_HEIGHT)) : 0;
              return (
                <div className="weekchart-day" key={day.key}>
                  <span className="weekchart-value">{count || ''}</span>
                  <div className="weekchart-track">
                    <div className={`weekchart-bar ${day.key === todayKey ? 'today' : ''}`} style={{ height }} />
                  </div>
                  <span className={`weekchart-label ${day.key === todayKey ? 'today' : ''}`}>
                    {weekdayFormat.format(day.date)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="cardtitle">This week</h2>
              <p className="cardhint">Based only on what you track in Daylo.</p>
            </div>
          </div>
          <dl className="summary-list">
            {summary.map(({ label, value }) => (
              <div className="summary-row" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
