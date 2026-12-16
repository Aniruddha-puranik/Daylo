'use client';

import { Check, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import type { Step, Task } from '@/lib/db/schema';
import { addStep, moveStep, removeStep, renameStep, toggleStep } from '@/lib/db/tasks';
import styles from './TaskSteps.module.css';

/**
 * A task's checklist: tick steps off, rename them in place, add one with Enter (the box stays ready for the next),
 * remove one with its × or by clearing its text, and reorder with Alt + arrow keys.
 */
export function TaskSteps({ task }: { task: Task }) {
  const steps = task.steps ?? [];
  const [draft, setDraft] = useState('');
  const adder = useRef<HTMLInputElement>(null);
  const done = steps.filter((step) => step.done).length;

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    // Clear the box at once, so the next step can be typed while this one saves.
    void addStep(task.id, draft);
    setDraft('');
    adder.current?.focus();
  }

  return (
    <div className={`field ${styles.steps}`}>
      <span className={styles.head}>
        Steps
        {steps.length > 0 && (
          <span className="tabular">
            {done} of {steps.length}
          </span>
        )}
      </span>
      {steps.length > 0 && (
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Steps done"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={done}
        >
          <span style={{ transform: `scaleX(${done / steps.length})` }} />
        </div>
      )}
      <ul className={styles.list}>
        <AnimatePresence initial={false}>
          {steps.map((step) => (
            <StepRow key={step.id} taskId={task.id} step={step} />
          ))}
        </AnimatePresence>
      </ul>
      <form className={styles.add} onSubmit={add}>
        <Plus aria-hidden="true" />
        <input
          ref={adder}
          className={styles.addInput}
          value={draft}
          maxLength={300}
          placeholder={steps.length ? 'Add another step' : 'Break it into steps'}
          aria-label="Add a step"
          onChange={(event) => setDraft(event.target.value)}
          disabled={steps.length >= 100}
        />
      </form>
    </div>
  );
}

function StepRow({ taskId, step }: { taskId: string; step: Step }) {
  const [title, setTitle] = useState(step.title);
  const [saved, setSaved] = useState(step.title);
  // Follow renames made elsewhere (another tab, undo) while leaving a draft being typed alone.
  if (saved !== step.title) {
    setSaved(step.title);
    setTitle(step.title);
  }

  const commit = () => {
    if (title.trim() !== step.title) void renameStep(taskId, step.id, title);
  };

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: 'spring', stiffness: 460, damping: 38 }}
      className={styles.step}
      data-done={step.done || undefined}
    >
      <button
        type="button"
        className={styles.check}
        aria-pressed={step.done}
        aria-label={step.done ? `Mark “${step.title}” as not done` : `Complete “${step.title}”`}
        onClick={() => void toggleStep(taskId, step.id)}
      >
        <Check aria-hidden="true" />
      </button>
      <input
        className={styles.title}
        value={title}
        maxLength={300}
        aria-label="Step"
        onChange={(event) => setTitle(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          else if (event.key === 'Escape') {
            setTitle(step.title);
            event.currentTarget.blur();
          } else if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            event.preventDefault();
            const input = event.currentTarget;
            void moveStep(taskId, step.id, event.key === 'ArrowUp' ? -1 : 1).then(() => input.focus());
          }
        }}
      />
      <button
        type="button"
        className={styles.remove}
        aria-label={`Remove “${step.title}”`}
        onClick={() => void removeStep(taskId, step.id)}
      >
        <X aria-hidden="true" />
      </button>
    </motion.li>
  );
}
