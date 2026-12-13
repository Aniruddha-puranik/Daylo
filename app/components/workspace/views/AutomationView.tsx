'use client';

import { Clock3, Info, Plus, Repeat, Trash2, WandSparkles } from 'lucide-react';
import {
  clearHydrationClock,
  requestNotificationPermission,
  resetHydrationClock,
} from '@/app/hooks/useHydrationReminder';
import { EmptyState } from '../../ui/EmptyState';
import { PageHeader } from '../../ui/PageHeader';
import { SettingRow } from '../../ui/SettingRow';
import { useWorkspace } from '../WorkspaceProvider';

const HYDRATION_INTERVALS = [
  { minutes: 30, label: '30 minutes' },
  { minutes: 45, label: '45 minutes' },
  { minutes: 60, label: '1 hour' },
  { minutes: 90, label: '1 hour 30 minutes' },
  { minutes: 120, label: '2 hours' },
  { minutes: 180, label: '3 hours' },
];

export function AutomationView() {
  const {
    automations,
    setAutomations,
    todayKey,
    openDialog,
    hydrationEnabled,
    setHydrationEnabled,
    hydrationInterval,
    setHydrationInterval,
  } = useWorkspace();

  const createAutomation = () => openDialog({ kind: 'automation' });

  function toggleHydration(enabled: boolean) {
    setHydrationEnabled(enabled);
    if (enabled) {
      resetHydrationClock();
      void requestNotificationPermission();
    } else {
      clearHydrationClock();
    }
  }

  function changeHydrationInterval(minutes: number) {
    setHydrationInterval(minutes);
    resetHydrationClock();
  }

  const toggleRule = (id: string) =>
    setAutomations((current) => current.map((rule) => (rule.id === id ? { ...rule, enabled: !rule.enabled } : rule)));
  const deleteRule = (id: string) => setAutomations((current) => current.filter((rule) => rule.id !== id));

  return (
    <div className="automation-page">
      <PageHeader
        title="Automation Studio"
        subtitle="Create recurring tasks that run while Daylo is open."
        actions={
          <button type="button" className="button" onClick={createAutomation}>
            <Plus size={14} /> New automation
          </button>
        }
      />

      <div className="grid automation-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="cardtitle">Your automations</h2>
              <p className="cardhint">Recurring tasks Daylo adds to your list on schedule.</p>
            </div>
          </div>

          {automations.length ? (
            <ul className="rule-list">
              {automations.map((rule) => {
                const ranToday = rule.lastRun === todayKey;
                const status = !rule.enabled ? 'Paused' : ranToday ? 'Ran today' : 'Active';
                return (
                  <li className={`rule-row ${rule.enabled ? '' : 'is-paused'}`} key={rule.id}>
                    <span className="rule-icon" aria-hidden="true">
                      <Repeat size={16} />
                    </span>
                    <div className="rule-copy">
                      <strong>{rule.title}</strong>
                      <span className="rule-meta">
                        <Clock3 size={12} aria-hidden="true" /> {rule.cadence === 'daily' ? 'Every day' : 'Weekdays'} at{' '}
                        {rule.time}
                        <span className={`status-chip ${status === 'Paused' ? '' : 'is-positive'}`}>{status}</span>
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      className="switch"
                      aria-label={`${rule.enabled ? 'Pause' : 'Enable'} automation ${rule.title}`}
                      checked={rule.enabled}
                      onChange={() => toggleRule(rule.id)}
                    />
                    <button
                      type="button"
                      className="iconbtn"
                      aria-label={`Delete automation ${rule.title}`}
                      onClick={() => deleteRule(rule.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={<WandSparkles size={22} />}
              title="No automations yet"
              description="Set up a recurring task and Daylo will add it at the scheduled time."
              action={
                <button type="button" className="button outline small" onClick={createAutomation}>
                  <Plus size={14} /> Create automation
                </button>
              }
            />
          )}

          <p className="card-footnote">
            <Info size={13} aria-hidden="true" />
            Schedules run while Daylo is open in this browser. Running them while it&apos;s closed would need a server
            scheduler.
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="cardtitle">Wellbeing</h2>
              <p className="cardhint">Gentle nudges while you work.</p>
            </div>
          </div>

          <div className="setting-list">
            <SettingRow
              asLabel
              className="hydration-setting"
              label="Water reminder"
              description="A hydration break on a schedule you choose."
            >
              <input
                type="checkbox"
                className="switch"
                aria-label="Enable hydration reminders"
                checked={hydrationEnabled}
                onChange={(event) => toggleHydration(event.target.checked)}
              />
            </SettingRow>
            <SettingRow label="Remind me every" description="Changing this restarts the timer.">
              <select
                aria-label="Hydration reminder frequency"
                className="field"
                value={hydrationInterval}
                disabled={!hydrationEnabled}
                onChange={(event) => changeHydrationInterval(Number(event.target.value))}
              >
                {HYDRATION_INTERVALS.map(({ minutes, label }) => (
                  <option key={minutes} value={minutes}>
                    {label}
                  </option>
                ))}
              </select>
            </SettingRow>
          </div>

          <p className="card-footnote">
            <Info size={13} aria-hidden="true" />
            Allow browser notifications to see reminders outside this tab.
          </p>
        </section>
      </div>
    </div>
  );
}
