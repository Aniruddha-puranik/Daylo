'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import styles from './Dialog.module.css';

/** Matches the exit transition in Dialog.module.css. */
const CLOSE_MS = 240;

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Hide the visible title (it stays available to screen readers). */
  hideTitle?: boolean;
  /** `panel` slides in from the right on desktop and up from the bottom on phones. */
  variant?: 'modal' | 'panel' | 'palette';
  children: React.ReactNode;
  footer?: React.ReactNode;
};

/**
 * Native <dialog>: focus trapping, Escape and the top layer come from the browser, not from code we maintain.
 */
export function Dialog({ open, onClose, title, hideTitle, variant = 'modal', children, footer }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Content stays mounted while the closing animation plays, then unmounts.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // React's autoFocus fires before the dialog is open, so mark the field with data-autofocus instead.
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && dialog.open) dialog.close();
    if (!open) {
      const id = window.setTimeout(() => setMounted(false), CLOSE_MS);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${styles[variant]}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        // A press on the backdrop lands on the <dialog> itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {mounted && (
        <div className={styles.body}>
          <header className={hideTitle ? styles.floating : styles.header}>
            <h2 id={titleId} className={hideTitle ? 'visually-hidden' : styles.title}>
              {title}
            </h2>
            {variant !== 'palette' && (
              <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
                <X />
              </button>
            )}
          </header>
          <div className={styles.content}>{children}</div>
          {footer && <footer className={styles.footer}>{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
