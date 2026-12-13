'use client';

import { Flame } from 'lucide-react';
import { formatMinutes } from '@/lib/dates';
import { useWorkspace } from './WorkspaceProvider';

export function StatsOverview() {
  const { stats, focusMinutesToday, week, habitLog } = useWorkspace();
  const weekCheckIns = week.reduce((sum, day) => sum + (habitLog[day.key]?.length ?? 0), 0);

  return (
    <div className="grid stats">
      <StatCard label="Tasks completed" footnote="You’re moving at your own pace">
        {stats.complete}
        <span className="statnum-total"> / {stats.total}</span>
      </StatCard>
      <StatCard label="Focus time today" footnote="From completed focus sessions">
        {formatMinutes(focusMinutesToday)}
      </StatCard>
      <StatCard label="Habit check-ins" footnote="This week across your habits">
        {weekCheckIns} <Flame size={17} className="statnum-icon" aria-hidden="true" />
      </StatCard>
      <StatCard label="Goal progress" footnote="Across your active goals">
        {stats.goalProgress}%
      </StatCard>
    </div>
  );
}

type StatCardProps = { label: string; footnote?: string; children: React.ReactNode };

export function StatCard({ label, footnote, children }: StatCardProps) {
  return (
    <div className="card">
      <div className="statlabel">{label}</div>
      <div className="statnum">{children}</div>
      {footnote && <div className="statfoot">{footnote}</div>}
    </div>
  );
}
