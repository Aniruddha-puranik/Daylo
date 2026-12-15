'use client';

import { useEffect } from 'react';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 14, paddingTop: 40 }}>
      <h1 className="display" style={{ fontSize: '2.4rem' }}>
        Something went wrong
      </h1>
      <p className="muted">Your data is safe on this device. Try again, or reload the page.</p>
      <button type="button" className="btn btn-primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
