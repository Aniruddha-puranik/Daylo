'use client';

import { Check, Copy, EllipsisVertical, Share, Smartphone, SquarePlus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, useSyncExternalStore } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useInstallPrompt, useInstallWay, type InstallWay } from '@/lib/install';
import styles from './InstallHelp.module.css';

/** What to do to install Daylo in this browser, in a sentence, with a button when one tap can do it. */
export function InstallSteps({ way }: { way: InstallWay }) {
  const install = useInstallPrompt();
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  if (way === 'installed') {
    return (
      <p className={styles.steps}>
        <Check aria-hidden="true" /> Daylo is installed on this device.
      </p>
    );
  }
  if (way === 'prompt') {
    return (
      <div className={styles.row}>
        <p className={styles.steps}>Opens in its own window, from your home screen, and works offline.</p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => void install?.().then((ok) => ok && toast.show('Daylo installed'))}
        >
          <Smartphone aria-hidden="true" /> Install
        </button>
      </div>
    );
  }
  if (way === 'ios') {
    return (
      <p className={styles.steps}>
        Tap <Share aria-label="Share" className={styles.inline} /> <strong>Share</strong> in Safari’s toolbar, scroll
        down and choose <SquarePlus aria-hidden="true" className={styles.inline} /> <strong>Add to Home Screen</strong>,
        then <strong>Add</strong>.
      </p>
    );
  }
  if (way === 'in-app') {
    return (
      <div className={styles.row}>
        <p className={styles.steps}>
          This browser is inside another app, and those cannot install apps. Open the <strong>⋯</strong> menu and choose{' '}
          <strong>Open in browser</strong> (or paste the link into Chrome or Safari), then install from there.
        </p>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            void navigator.clipboard?.writeText(window.location.origin).then(() => {
              setCopied(true);
              toast.show('Link copied');
            })
          }
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Copy link
        </button>
      </div>
    );
  }
  return (
    <p className={styles.steps}>
      Open your browser’s menu <EllipsisVertical aria-label="menu" className={styles.inline} /> and choose{' '}
      <strong>Install app</strong> or <strong>Add to Home screen</strong>. On a computer, look for the install icon at
      the right of the address bar.
    </p>
  );
}

const DISMISS_KEY = 'daylo-install-hint';
const PHONE_QUERY = '(max-width: 860px)';
const noSubscribe = () => () => undefined;

/** A one-time nudge on phones that are not running Daylo as an app yet, with the right steps for the browser. */
export function InstallCard() {
  const way = useInstallWay();
  const show = useSyncExternalStore(
    noSubscribe,
    () => window.matchMedia(PHONE_QUERY).matches && localStorage.getItem(DISMISS_KEY) !== 'dismissed',
    () => false,
  );
  const [hidden, setHidden] = useState(false);
  if (!show || hidden || !way || way === 'installed') return null;

  return (
    <motion.section
      className={`card ${styles.card}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      aria-labelledby="install-title"
    >
      <div className={styles.head}>
        <span className={styles.badge}>
          <Smartphone aria-hidden="true" />
        </span>
        <h2 id="install-title" className={styles.title}>
          Put Daylo on your home screen
        </h2>
        <button
          type="button"
          className="btn btn-ghost btn-icon btn-sm"
          aria-label="Not now"
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, 'dismissed');
            setHidden(true);
          }}
        >
          <X aria-hidden="true" />
        </button>
      </div>
      <InstallSteps way={way} />
    </motion.section>
  );
}
