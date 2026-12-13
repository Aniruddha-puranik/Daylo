'use client';

import { FOCUS_DURATIONS } from '@/app/hooks/useFocusTimer';
import { formatCountdown } from '@/lib/dates';
import { useWorkspace } from '../WorkspaceProvider';

const START_LABEL = { idle: 'Start focus', running: 'Pause', paused: 'Resume focus' } as const;

export function FocusView() {
  const { tasks, focusTimer, focusTaskId, setFocusTaskId } = useWorkspace();
  const { minutes, secondsLeft, status, toggle, reset } = focusTimer;
  const openTasks = tasks.filter((task) => !task.done);

  return (
    <section className="card focus-card">
      <div className="eyebrow">FOCUS SPACE</div>
      <h1>Make room for one thing.</h1>

      <div className="focus-presets" role="group" aria-label="Focus duration">
        {FOCUS_DURATIONS.map((duration) => (
          <button
            key={duration}
            type="button"
            aria-pressed={minutes === duration}
            aria-label={`${duration} minutes`}
            className={`preset-pill ${minutes === duration ? 'active' : ''}`}
            disabled={status === 'running'}
            onClick={() => reset(duration)}
          >
            {duration}m
          </button>
        ))}
      </div>

      <div className="focus-controls">
        <select
          aria-label="Focus task"
          className="field"
          value={focusTaskId}
          onChange={(event) => setFocusTaskId(event.target.value)}
        >
          <option value="">Choose a task (optional)</option>
          {openTasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
        </select>
      </div>

      <div className="timer-display" role="timer" aria-live="off">
        {formatCountdown(secondsLeft)}
      </div>

      <div className="focus-actions">
        <button type="button" className="button lime" onClick={toggle}>
          {START_LABEL[status]}
        </button>
        <button type="button" className="button focus-reset" onClick={() => reset()}>
          Reset
        </button>
      </div>

      <p className="focus-footnote">
        Timer is saved on this device. Browser sleep may delay updates while the page is suspended.
      </p>
    </section>
  );
}
