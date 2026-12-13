'use client';

import { useState, type FormEvent } from 'react';

type NamePromptProps = { onSubmit: (name: string) => void };

export function NamePrompt({ onSubmit }: NamePromptProps) {
  const [name, setName] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(name.trim());
  }

  return (
    <div className="modalback onboarding-back">
      <form
        className="modal onboarding-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="name-welcome-title"
        onSubmit={submit}
      >
        <div className="eyebrow">MAKE EVERY DAY COUNT</div>
        <h2 id="name-welcome-title">A workspace that feels like yours.</h2>
        <p>What should we call you? Daylo will use your name in your daily greeting.</p>
        <div className="formstack">
          <input
            autoFocus
            aria-label="Your name"
            className="field"
            placeholder="Your name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" className="button">
            Continue
          </button>
          <button type="button" className="button outline small" onClick={() => onSubmit('')}>
            Continue without name
          </button>
        </div>
      </form>
    </div>
  );
}
