'use client';

import { Check, LoaderCircle, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Dialog } from '@/components/ui/Dialog';
import { addDays, formatDuration, formatTime, minutesOfDay, nowTime, timeFromMinutes } from '@/lib/dates';
import { useSettings, useTasks, useToday } from '@/lib/db/hooks';
import { createTask, updateTask } from '@/lib/db/tasks';
import { localPlan, type Plan, type PlanRequest } from '@/lib/planner';
import { selectInbox, selectToday } from '@/lib/select';
import styles from './PlannerDialog.module.css';

type Status = { kind: 'idle' } | { kind: 'loading' } | { kind: 'ready'; plan: Plan; notice?: string };

/** After this, there is too little of today left to plan, so the planner offers tomorrow instead. */
const LATE = 21 * 60;

const FALLBACK_NOTICE: Record<string, string> = {
  not_configured: 'AI planning is not set up on this server, so this plan was made on your device.',
  rate_limited: 'The AI planner is busy. This plan was made on your device instead.',
  unavailable: 'The AI models did not answer in time. This plan was made on your device instead.',
  offline: 'You are offline. This plan was made on your device.',
  own_key_rejected:
    'OpenRouter turned down your key (it may be revoked or out of credit), so this plan was made on your device. Check it in Settings.',
};

/**
 * "Plan my day": proposes time blocks for today's tasks. Nothing changes until the user applies the plan,
 * and they can untick any block first.
 */
export function PlannerDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Plan my day" variant="panel">
      <Planner onClose={onClose} />
    </Dialog>
  );
}

function Planner({ onClose }: { onClose: () => void }) {
  const tasks = useTasks();
  const today = useToday();
  const { hour12 } = useSettings();
  const toast = useToast();
  const [late] = useState(() => minutesOfDay(nowTime()) >= LATE);
  const day = late ? addDays(today, 1) : today;
  const [until, setUntil] = useState(() =>
    late ? '18:00' : timeFromMinutes(Math.max(18 * 60, minutesOfDay(nowTime()) + 180)),
  );
  const [note, setNote] = useState('');
  const [useAi, setUseAi] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [skipped, setSkipped] = useState<Set<number>>(new Set());

  const candidates = useMemo(() => {
    const view = selectToday(tasks ?? [], today);
    // Today and overdue first; unscheduled inbox items can fill spare time.
    const inbox = selectInbox(tasks ?? []).filter((task) => task.dueDate === null);
    return [...view.overdue, ...view.due, ...inbox].slice(0, 40);
  }, [tasks, today]);

  // With AI on, a note alone ("2 hours of study, water reminders") is enough to plan from.
  const fromNote = useAi && note.trim().length > 0;
  const canPlan = candidates.length > 0 || fromNote;

  async function suggest() {
    setStatus({ kind: 'loading' });
    setSkipped(new Set());
    const request: PlanRequest = {
      date: day,
      now: late ? '09:00' : nowTime(),
      until,
      note: note.trim(),
      tasks: candidates.map((task) => ({
        id: task.id,
        title: task.title.slice(0, 200),
        priority: task.priority,
        estimate: task.estimate,
        dueTime: task.dueDate === day ? task.dueTime : null,
        overdue: task.dueDate !== null && task.dueDate < today,
      })),
    };
    if (!useAi) {
      setStatus({ kind: 'ready', plan: localPlan(request) });
      return;
    }
    let notice = FALLBACK_NOTICE.unavailable;
    try {
      if (!navigator.onLine) throw new Error('offline');
      const response = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (response.ok) {
        setStatus({ kind: 'ready', plan: (await response.json()) as Plan });
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      notice = FALLBACK_NOTICE[body.error ?? ''] ?? notice;
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'offline') notice = FALLBACK_NOTICE.offline;
    }
    // Planning from a note alone needs the AI; there is nothing for the on-device planner to lay out.
    if (request.tasks.length === 0) notice = `${notice} Your note needs the AI, so try again in a moment.`;
    setStatus({ kind: 'ready', plan: localPlan(request), notice });
  }

  async function apply(plan: Plan) {
    const chosen = plan.blocks.filter((_, index) => !skipped.has(index));
    for (const block of chosen) {
      if (block.taskId) {
        await updateTask(block.taskId, { dueDate: day, dueTime: block.start, estimate: block.minutes });
      } else {
        await createTask({ title: block.title, dueDate: day, dueTime: block.start, estimate: block.minutes });
      }
    }
    toast.show(
      `Planned ${chosen.length} ${chosen.length === 1 ? 'block' : 'blocks'} for ${late ? 'tomorrow' : 'today'}`,
    );
    onClose();
  }

  if (status.kind === 'ready') {
    const { plan } = status;
    const chosen = plan.blocks.length - skipped.size;
    return (
      <div className={styles.planner}>
        <div className={styles.summary}>
          <span className={`chip ${styles.source}`}>
            <Sparkles aria-hidden="true" /> {plan.source === 'ai' ? 'AI plan' : 'Smart schedule'}
          </span>
          <p>{plan.summary}</p>
          {status.notice && <p className="hint">{status.notice}</p>}
        </div>

        <ol className={styles.blocks}>
          {plan.blocks.map((block, index) => {
            const on = !skipped.has(index);
            return (
              <li key={`${block.start}-${index}`}>
                <button
                  type="button"
                  className={styles.block}
                  aria-pressed={on}
                  onClick={() =>
                    setSkipped((current) => {
                      const next = new Set(current);
                      if (next.has(index)) next.delete(index);
                      else next.add(index);
                      return next;
                    })
                  }
                >
                  <span className={styles.time}>{formatTime(block.start, hour12)}</span>
                  <span className={styles.blockBody}>
                    <span>{block.title}</span>
                    <span className="hint">
                      {formatDuration(block.minutes)}
                      {block.taskId ? '' : ' · new task'}
                    </span>
                  </span>
                  <span className={styles.tick}>{on && <Check aria-hidden="true" />}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {plan.unplaced.length > 0 && (
          <p className="hint">
            Not today: {plan.unplaced.slice(0, 5).join(', ')}
            {plan.unplaced.length > 5 ? '…' : ''}
          </p>
        )}

        <div className={styles.actions}>
          <button type="button" className="btn btn-ghost" onClick={() => setStatus({ kind: 'idle' })}>
            Start over
          </button>
          <button type="button" className="btn btn-primary" disabled={chosen === 0} onClick={() => void apply(plan)}>
            Apply {chosen} {chosen === 1 ? 'block' : 'blocks'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className={styles.planner}
      onSubmit={(event) => {
        event.preventDefault();
        void suggest();
      }}
    >
      {late && <p className={styles.late}>It is late, so this plans tomorrow from 9 AM. Get some rest.</p>}
      <p className="muted">
        {candidates.length > 0
          ? `Daylo will lay out ${candidates.length} ${candidates.length === 1 ? 'task' : 'tasks'} from today, overdue and your inbox as time blocks.`
          : 'No tasks yet? Describe your day below, like study time, workouts or reminders, and the AI will build it.'}{' '}
        Nothing changes until you apply it.
      </p>
      <label className="field">
        <span>Plan until</span>
        <input
          type="time"
          className="input"
          value={until}
          onChange={(event) => setUntil(event.target.value || '18:00')}
        />
      </label>
      <label className="field">
        <span>Anything to keep in mind? (optional)</span>
        <textarea
          className="textarea"
          value={note}
          maxLength={500}
          onChange={(event) => setNote(event.target.value)}
          placeholder="e.g. Gym at 6, low energy after lunch, deep work in the morning"
        />
      </label>
      <label className={styles.toggle}>
        <input type="checkbox" checked={useAi} onChange={(event) => setUseAi(event.target.checked)} />
        <span>
          Use AI
          <span className="hint">
            {' '}
            · sends task titles and your note to the AI service; free models may log requests
          </span>
        </span>
      </label>
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={status.kind === 'loading' || !canPlan}>
          {status.kind === 'loading' ? (
            <>
              <LoaderCircle className={styles.spin} aria-hidden="true" /> Planning…
            </>
          ) : (
            <>
              <Sparkles aria-hidden="true" /> Suggest a plan
            </>
          )}
        </button>
      </div>
      {!canPlan && (
        <p className="hint">
          {useAi
            ? 'Add a few tasks, or write what you want to fit into your day above.'
            : 'Add a few tasks first, or turn on Use AI to plan from a note.'}
        </p>
      )}
    </form>
  );
}
