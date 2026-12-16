'use client';

import { Bell, CalendarPlus, Compass, Download, Smartphone, Trash2, Upload } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { PageHeader } from '@/components/ui/PageHeader';
import { Segmented } from '@/components/ui/Segmented';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { eraseEverything, exportBackup, importBackup } from '@/lib/db/backup';
import { db } from '@/lib/db/database';
import { useSettings, useToday } from '@/lib/db/hooks';
import type { Settings } from '@/lib/db/schema';
import { updateSettings } from '@/lib/db/wellbeing';
import { buildCalendar, downloadCalendar } from '@/lib/ics';
import { useInstallPrompt } from '@/lib/install';
import { notificationPermission, requestNotifications } from '@/lib/notify';
import { applyTheme, readTheme, type ThemeChoice } from '@/lib/theme';
import { AiKeySection } from './AiKeySection';
import { Row, Section } from './parts';
import styles from './SettingsView.module.css';

const noSubscribe = () => () => undefined;

const subscribeTheme = (listener: () => void) => {
  window.addEventListener('daylo:theme', listener);
  return () => window.removeEventListener('daylo:theme', listener);
};

function NumberSelect({
  value,
  options,
  unit,
  onChange,
  label,
}: {
  value: number;
  options: number[];
  unit: string;
  onChange: (value: number) => void;
  label: string;
}) {
  return (
    <select
      className={`select ${styles.small}`}
      value={value}
      aria-label={label}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      {[...new Set([...options, value])]
        .sort((a, b) => a - b)
        .map((option) => (
          <option key={option} value={option}>
            {option} {unit}
          </option>
        ))}
    </select>
  );
}

export function SettingsView() {
  const settings = useSettings();
  const toast = useToast();
  const today = useToday();
  const install = useInstallPrompt();
  const theme = useSyncExternalStore<ThemeChoice>(subscribeTheme, readTheme, () => 'system');
  const [name, setName] = useState(settings.name);
  const [savedName, setSavedName] = useState(settings.name);
  const initialPermission = useSyncExternalStore(noSubscribe, notificationPermission, () => 'default' as const);
  const [askedPermission, setPermission] = useState<ReturnType<typeof notificationPermission> | null>(null);
  const permission = askedPermission ?? initialPermission;
  const [erasing, setErasing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  if (savedName !== settings.name) {
    setSavedName(settings.name);
    setName(settings.name);
  }

  const save = (patch: Partial<Omit<Settings, 'id' | 'updatedAt'>>) => void updateSettings(patch);

  async function exportCalendar() {
    const all = await db.tasks.toArray();
    const upcoming = all.filter((task) => task.repeat !== null || (task.dueDate !== null && task.dueDate >= today));
    if (!upcoming.some((task) => task.deletedAt === null && task.completedAt === null && task.dueDate)) {
      toast.show('No dated tasks to export yet');
      return;
    }
    downloadCalendar(buildCalendar(upcoming, settings.reminderLead), 'daylo.ics');
  }

  async function toggleReminders(on: boolean) {
    if (on && !(await requestNotifications())) {
      setPermission(notificationPermission());
      toast.show('Notifications are blocked in your browser settings.');
      return;
    }
    setPermission(notificationPermission());
    save({ reminders: on });
  }

  async function download() {
    const backup = await exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daylo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.show('Backup downloaded');
  }

  async function restore(file: File) {
    const result = await importBackup(await file.text());
    toast.show(result.ok ? `Restored ${result.tasks} tasks` : result.error);
  }

  return (
    <>
      <PageHeader eyebrow="Daylo" title="Settings" />

      <div className={styles.sections}>
        <Section title="You">
          <Row title="Name" hint="Used in your greeting on Today.">
            <input
              className={`input ${styles.medium}`}
              value={name}
              maxLength={60}
              placeholder="Your first name"
              onChange={(event) => setName(event.target.value)}
              onBlur={() => name.trim() !== settings.name && save({ name: name.trim() })}
            />
          </Row>
        </Section>

        <Section title="Appearance">
          <Row title="Theme">
            <Segmented
              label="Theme"
              value={theme}
              onChange={applyTheme}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
          </Row>
          <Row title="Week starts on">
            <Segmented
              label="Week starts on"
              value={String(settings.weekStartsOn)}
              onChange={(value) => save({ weekStartsOn: Number(value) as 0 | 1 })}
              options={[
                { value: '1', label: 'Monday' },
                { value: '0', label: 'Sunday' },
              ]}
            />
          </Row>
          <Row title="Clock">
            <Segmented
              label="Clock"
              value={settings.hour12 ? '12' : '24'}
              onChange={(value) => save({ hour12: value === '12' })}
              options={[
                { value: '12', label: '12-hour' },
                { value: '24', label: '24-hour' },
              ]}
            />
          </Row>
        </Section>

        <Section title="Focus">
          <Row title="Focus block">
            <NumberSelect
              label="Focus block"
              value={settings.focusMinutes}
              options={[15, 20, 25, 30, 45, 50, 60, 90]}
              unit="min"
              onChange={(focusMinutes) => save({ focusMinutes })}
            />
          </Row>
          <Row title="Short break">
            <NumberSelect
              label="Short break"
              value={settings.shortBreakMinutes}
              options={[3, 5, 10, 15]}
              unit="min"
              onChange={(shortBreakMinutes) => save({ shortBreakMinutes })}
            />
          </Row>
          <Row title="Long break" hint="After every fourth focus block.">
            <NumberSelect
              label="Long break"
              value={settings.longBreakMinutes}
              options={[10, 15, 20, 30]}
              unit="min"
              onChange={(longBreakMinutes) => save({ longBreakMinutes })}
            />
          </Row>
          <Row title="Sounds" hint="Chimes for timers, completed tasks and breathing cues.">
            <Switch label="Sounds" checked={settings.sounds} onChange={(sounds) => save({ sounds })} />
          </Row>
        </Section>

        <Section title="Reminders">
          <Row
            title="Remind me about timed tasks"
            hint={
              permission === 'denied'
                ? 'Notifications are blocked. Allow them for this site in your browser settings.'
                : permission === 'unsupported'
                  ? 'This browser does not support notifications.'
                  : 'Works while Daylo is open, in a tab or as an installed app.'
            }
          >
            <Switch
              label="Reminders"
              checked={settings.reminders && permission === 'granted'}
              onChange={(on) => void toggleReminders(on)}
            />
          </Row>
          {settings.reminders && permission === 'granted' && (
            <Row title="How early">
              <NumberSelect
                label="Reminder lead time"
                value={settings.reminderLead}
                options={[0, 5, 10, 15, 30, 60]}
                unit="min before"
                onChange={(reminderLead) => save({ reminderLead })}
              />
            </Row>
          )}
          <Row
            title="Reminders when Daylo is closed"
            hint={`Browsers cannot wake a closed web app, but your calendar can. Export your dated tasks with alerts ${
              settings.reminderLead ? `${settings.reminderLead} min before` : 'at their time'
            }; all-day ones alert at 9 AM. Export again after big changes.`}
          >
            <button type="button" className="btn btn-sm" onClick={exportCalendar}>
              <CalendarPlus aria-hidden="true" /> Export to calendar
            </button>
          </Row>
          {permission === 'default' && !settings.reminders && (
            <Row title="Allow notifications" hint="Your browser will ask once.">
              <button type="button" className="btn btn-sm" onClick={() => void toggleReminders(true)}>
                <Bell aria-hidden="true" /> Allow
              </button>
            </Row>
          )}
        </Section>

        <Section title="Planner">
          <Row
            title="Plan my day"
            hint="Suggests time blocks for today. Works on your device; add an AI key under Advanced for smarter plans."
          >
            <Switch
              label="Plan my day"
              checked={settings.plannerEnabled}
              onChange={(plannerEnabled) => save({ plannerEnabled })}
            />
          </Row>
        </Section>

        <Section title="App">
          <Row
            title="Install Daylo"
            hint={
              install
                ? 'Opens in its own window and works offline.'
                : 'Use your browser’s “Install” or “Add to Home Screen” option.'
            }
          >
            <button
              type="button"
              className="btn btn-sm"
              disabled={!install}
              onClick={() => void install?.().then((ok) => ok && toast.show('Daylo installed'))}
            >
              <Smartphone aria-hidden="true" /> Install
            </button>
          </Row>
          <Row title="Tour" hint="A quick guided look at where everything is.">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void updateSettings({ toured: false, onboarded: true })}
            >
              <Compass aria-hidden="true" /> Take the tour
            </button>
          </Row>
        </Section>

        <Section title="Advanced" id="ai">
          <AiKeySection />
        </Section>

        <Section title="Your data">
          <Row title="Export a backup" hint="Everything lives on this device. Keep a copy somewhere safe.">
            <button type="button" className="btn btn-sm" onClick={() => void download()}>
              <Download aria-hidden="true" /> Export
            </button>
          </Row>
          <Row title="Restore a backup" hint="Replaces what is here now.">
            <button type="button" className="btn btn-sm" onClick={() => fileInput.current?.click()}>
              <Upload aria-hidden="true" /> Import
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void restore(file);
                event.target.value = '';
              }}
            />
          </Row>
          <Row title="Erase everything" hint="Deletes all tasks, projects, habits and history on this device.">
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setErasing(true)}>
              <Trash2 aria-hidden="true" /> Erase
            </button>
          </Row>
        </Section>

        <p className={`hint ${styles.about}`}>
          Daylo 2 · Your data never leaves this device unless you use the AI planner.
        </p>
      </div>

      <Dialog
        open={erasing}
        onClose={() => setErasing(false)}
        title="Erase everything?"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setErasing(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                void eraseEverything().then(() => {
                  setErasing(false);
                  toast.show('All data erased');
                })
              }
            >
              Erase everything
            </button>
          </>
        }
      >
        <p className="muted">This cannot be undone. Export a backup first if you might want it back.</p>
      </Dialog>
    </>
  );
}
