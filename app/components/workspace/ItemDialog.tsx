'use client';

import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PRIORITIES, type AutomationCadence, type Priority } from '@/lib/productivity';
import { useWorkspace, type DialogState } from './WorkspaceProvider';

type DialogCopy = {
  heading: string;
  titleLabel: string;
  placeholder: string;
  submit: string;
  hasPriority?: boolean;
  hasDetails?: boolean;
  detailsLabel?: string;
};

function copyFor(dialog: DialogState): DialogCopy {
  switch (dialog.kind) {
    case 'task':
      return {
        heading: 'Add a task',
        titleLabel: 'Task title',
        placeholder: 'What needs to get done?',
        submit: 'Create task',
        hasPriority: true,
      };
    case 'habit':
      return {
        heading: 'Create a habit',
        titleLabel: 'Habit title',
        placeholder: 'What habit would you like to build?',
        submit: 'Create habit',
      };
    case 'goal':
      return {
        heading: 'Create a goal',
        titleLabel: 'Goal title',
        placeholder: 'What would you like to achieve?',
        submit: 'Create goal',
        hasPriority: true,
        hasDetails: true,
        detailsLabel: 'Goal details',
      };
    case 'automation':
      return {
        heading: 'Create an automation',
        titleLabel: 'Automation title',
        placeholder: 'What task should Daylo create?',
        submit: 'Save automation',
      };
    case 'note':
      return {
        heading: dialog.note ? 'Edit note' : 'New note',
        titleLabel: 'Note title',
        placeholder: 'Give your note a title',
        submit: dialog.note ? 'Save changes' : 'Save note',
        hasDetails: true,
        detailsLabel: 'Note details',
      };
  }
}

/** One dialog for creating tasks, habits, goals, automations, and for creating or editing notes. */
export function ItemDialog({ dialog }: { dialog: DialogState }) {
  const { closeDialog, addTask, addHabit, addGoal, saveNote, addAutomation, showToast } = useWorkspace();
  const editingNote = dialog.kind === 'note' ? dialog.note : undefined;

  const [title, setTitle] = useState(editingNote?.title ?? '');
  const [details, setDetails] = useState(editingNote?.body ?? '');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [time, setTime] = useState('08:30');
  const [cadence, setCadence] = useState<AutomationCadence>('weekdays');

  const copy = copyFor(dialog);
  const trimmedTitle = title.trim();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDialog();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeDialog]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!trimmedTitle) return;

    switch (dialog.kind) {
      case 'task':
        addTask({ title: trimmedTitle, priority });
        break;
      case 'habit':
        if (!addHabit(trimmedTitle)) {
          showToast(`You’re already tracking “${trimmedTitle}”.`);
          return;
        }
        break;
      case 'goal':
        addGoal({ title: trimmedTitle, detail: details.trim(), priority });
        break;
      case 'automation':
        addAutomation({ title: trimmedTitle, time, cadence });
        showToast('Automation saved. It will add this task while Daylo is open at the scheduled time.');
        break;
      case 'note':
        saveNote({ id: editingNote?.id, title: trimmedTitle, body: details.trim() });
        break;
    }
    closeDialog();
  }

  return (
    <div
      className="modalback"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="item-dialog-title" onSubmit={submit}>
        <div className="row">
          <h3 id="item-dialog-title">{copy.heading}</h3>
          <button type="button" className="iconbtn" aria-label="Close dialog" onClick={closeDialog}>
            <X size={17} />
          </button>
        </div>

        <div className="formstack">
          <input
            autoFocus
            aria-label={copy.titleLabel}
            className="field"
            placeholder={copy.placeholder}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />

          {copy.hasPriority && (
            <label className="automation-field">
              Priority
              <select
                aria-label={`${dialog.kind === 'task' ? 'Task' : 'Goal'} priority`}
                className="field"
                value={priority}
                onChange={(event) => setPriority(event.target.value as Priority)}
              >
                {PRIORITIES.map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </select>
            </label>
          )}

          {dialog.kind === 'automation' && (
            <>
              <label className="automation-field">
                Run time
                <input
                  aria-label="Automation time"
                  className="field"
                  type="time"
                  required
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                />
              </label>
              <label className="automation-field">
                Repeat
                <select
                  aria-label="Automation cadence"
                  className="field"
                  value={cadence}
                  onChange={(event) => setCadence(event.target.value as AutomationCadence)}
                >
                  <option value="weekdays">Every weekday</option>
                  <option value="daily">Every day</option>
                </select>
              </label>
            </>
          )}

          {copy.hasDetails && (
            <textarea
              aria-label={copy.detailsLabel}
              className="field"
              rows={5}
              placeholder="Add a little more detail…"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
            />
          )}

          <button type="submit" className="button" disabled={!trimmedTitle}>
            {copy.submit}
          </button>
        </div>
      </form>
    </div>
  );
}
