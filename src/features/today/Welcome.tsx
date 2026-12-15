'use client';

import { useState } from 'react';
import { updateSettings } from '@/lib/db/wellbeing';
import styles from './Welcome.module.css';

const EXAMPLES = [
  ['Pay rent monthly #home', 'repeats every month in a Home project'],
  ['Call Sam tomorrow 4pm !1', 'top priority, tomorrow at 4 PM'],
  ['Standup every weekday 9:30am ~15m', 'weekdays, with 15 minutes planned'],
];

/** First-run card: one question and a short lesson in quick add, instead of a multi-step tour. */
export function Welcome() {
  const [name, setName] = useState('');

  return (
    <section className={`card rise ${styles.welcome}`} aria-labelledby="welcome-title">
      <div className={styles.intro}>
        <h2 id="welcome-title" className="display">
          Welcome to Daylo
        </h2>
        <p className="muted">
          A calm place to plan your day, focus, and breathe. Everything stays on this device. Type tasks the way you
          would say them:
        </p>
      </div>
      <ul className={styles.examples}>
        {EXAMPLES.map(([text, meaning]) => (
          <li key={text}>
            <code>{text}</code>
            <span className="muted">{meaning}</span>
          </li>
        ))}
      </ul>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void updateSettings({ name: name.trim(), onboarded: true });
        }}
      >
        <label className="field">
          <span>What should we call you? (optional)</span>
          <input
            className="input"
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your first name"
          />
        </label>
        <button type="submit" className="btn btn-primary">
          Get started
        </button>
      </form>
      <p className="hint">
        Press <span className="kbd">N</span> anywhere to add a task, or <span className="kbd">Ctrl</span>{' '}
        <span className="kbd">K</span> to search and jump around.
      </p>
    </section>
  );
}
