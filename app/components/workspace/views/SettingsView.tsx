'use client';

import { Download, Info, Upload } from 'lucide-react';
import type { ChangeEvent } from 'react';
import { FREE_MODELS } from '@/lib/ai-models';
import { downloadJson, exportWorkspaceData, importWorkspaceData } from '@/lib/backup';
import { toDateKey } from '@/lib/dates';
import { reloadPersistentState } from '@/lib/storage';
import { PageHeader } from '../../ui/PageHeader';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { SettingRow } from '../../ui/SettingRow';
import { useWorkspace } from '../WorkspaceProvider';

const THEMES = ['Light', 'Dark'] as const;

type SettingsViewProps = {
  onStartTour: () => void;
  onDataCleared: () => void;
};

export function SettingsView({ onStartTour, onDataCleared }: SettingsViewProps) {
  const { dark, setDark, userName, setUserName, model, setModel, notify, showToast, clearAllData } = useWorkspace();

  function exportBackup() {
    downloadJson(`daylo-backup-${toDateKey(new Date())}.json`, exportWorkspaceData());
    notify('Workspace backup exported.');
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const result = importWorkspaceData(await file.text());
    input.value = ''; // allow re-importing the same file
    if (!result.success) {
      showToast(`Import failed: ${result.error}`);
      return;
    }
    reloadPersistentState();
    notify(`Backup restored (${result.count} items).`);
  }

  function clearData() {
    if (!window.confirm('Clear your Daylo tasks, notes, goals, habits, and chats from this browser?')) return;
    clearAllData();
    onDataCleared();
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Make Daylo feel like yours." />

      <div className="grid settings-grid">
        <section className="card">
          <div className="card-head">
            <h2 className="cardtitle">Profile & appearance</h2>
          </div>
          <div className="setting-list">
            <SettingRow label="Your name" description="Used in your daily greeting.">
              <input
                aria-label="Your name"
                className="field"
                value={userName}
                onChange={(event) => setUserName(event.target.value)}
                placeholder="Optional"
              />
            </SettingRow>
            <SettingRow label="Theme" description="Choose the workspace mood.">
              <SegmentedControl
                label="Theme"
                options={THEMES}
                value={dark ? 'Dark' : 'Light'}
                onChange={(theme) => setDark(theme === 'Dark')}
              />
            </SettingRow>
            <SettingRow label="Guided tour" description="A quick walk through each part of Daylo.">
              <button type="button" className="button outline small tour-launch" onClick={onStartTour}>
                Start tour
              </button>
            </SettingRow>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="cardtitle">AI assistant</h2>
          </div>
          <div className="setting-list">
            <SettingRow label="Preferred model" description="Tried first; busy models fall back to other free ones.">
              <select
                aria-label="Free model"
                className="field"
                value={model}
                onChange={(event) => setModel(event.target.value)}
              >
                {FREE_MODELS.map(({ id, label }) => (
                  <option value={id} key={id}>
                    {label}
                  </option>
                ))}
              </select>
            </SettingRow>
          </div>
          <p className="card-footnote">
            <Info size={13} aria-hidden="true" />
            Replies show which model answered. Open tasks and goals may be shared with OpenRouter as context.
          </p>
        </section>

        <section className="card settings-data">
          <div className="card-head">
            <div>
              <h2 className="cardtitle">Your data</h2>
              <p className="cardhint">Everything is stored in this browser. There is no account or cloud sync.</p>
            </div>
          </div>
          <div className="setting-list">
            <SettingRow label="Backup" description="Download a JSON file, or restore one you saved earlier.">
              <span className="button-group">
                <button type="button" className="button outline small" onClick={exportBackup}>
                  <Download size={14} /> Export backup
                </button>
                <label className="button outline small file-button">
                  <Upload size={14} /> Import backup
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="visually-hidden"
                    aria-label="Import backup file"
                    onChange={importBackup}
                  />
                </label>
              </span>
            </SettingRow>
            <SettingRow
              label="Clear local data"
              description="Removes tasks, notes, goals, habits, and chats from this browser."
            >
              <button type="button" className="button danger small" onClick={clearData}>
                Clear local data
              </button>
            </SettingRow>
          </div>
        </section>
      </div>
    </>
  );
}
