'use client';

import { ExternalLink, KeyRound, LoaderCircle, Unplug } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { connectUrl, disconnect, fetchKeyStatus, saveKey, type KeyStatus } from '@/lib/openrouter-connect';
import { Row } from './parts';
import styles from './SettingsView.module.css';

const money = (dollars: number) => `$${dollars.toFixed(2)}`;

/**
 * "Use your own OpenRouter account": optional. Plan my day then runs on the person's own account. The key never
 * reaches this page's scripts; the server keeps it in a sealed, script-proof cookie on this device.
 */
export function AiKeySection() {
  const toast = useToast();
  const [status, setStatus] = useState<KeyStatus | null | 'loading'>('loading');
  const [busy, setBusy] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [draft, setDraft] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const refresh = useCallback(async () => setStatus(await fetchKeyStatus()), []);
  useEffect(() => {
    let live = true;
    void fetchKeyStatus().then((next) => live && setStatus(next));
    return () => {
      live = false;
    };
  }, []);

  async function connect() {
    setBusy(true);
    window.location.assign(await connectUrl(window.location.origin));
  }

  async function submitKey(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    const result = await saveKey(draft.trim());
    setBusy(false);
    if (!result.ok) {
      setProblem(result.message ?? 'That key did not work.');
      return;
    }
    setDraft('');
    setPasting(false);
    toast.show('Key saved. Plan my day now uses your OpenRouter account.');
    await refresh();
  }

  async function remove() {
    setBusy(true);
    await disconnect();
    setBusy(false);
    toast.show('OpenRouter disconnected from this device.');
    await refresh();
  }

  if (status === 'loading') {
    return (
      <Row title="AI key (OpenRouter)" hint="Checking…">
        <LoaderCircle aria-hidden="true" className={styles.spin} />
      </Row>
    );
  }
  // Always visible, so people can find it; explain why it cannot be used right now.
  if (!status || !status.available) {
    return (
      <Row
        title="AI key (OpenRouter)"
        hint={
          !status
            ? 'Could not reach Daylo to check. Connect to the internet and reopen Settings.'
            : 'Not available on this server yet: its owner needs to set KEY_COOKIE_SECRET. Plan my day still works on your device.'
        }
      >
        <button type="button" className="btn btn-sm" disabled>
          <KeyRound aria-hidden="true" /> Connect
        </button>
      </Row>
    );
  }

  if (status.connected) {
    const { info } = status;
    const detail = !status.valid
      ? 'OpenRouter says this key no longer works. Remove it and connect again.'
      : info
        ? `${status.masked} · ${money(info.usage)} used${info.limit !== null ? ` of ${money(info.limit)}` : ''}`
        : `${status.masked} · usage unavailable right now`;
    return (
      <Row title="OpenRouter connected" hint={<span className={status.valid ? undefined : styles.warn}>{detail}</span>}>
        <a className="btn btn-sm" href={status.settingsUrl} target="_blank" rel="noopener noreferrer">
          Limits <ExternalLink aria-hidden="true" />
        </a>
        <button type="button" className="btn btn-sm" onClick={() => void remove()} disabled={busy}>
          <Unplug aria-hidden="true" /> Remove
        </button>
      </Row>
    );
  }

  return (
    <>
      <Row
        title="AI key (OpenRouter)"
        hint="Optional. Sign in to OpenRouter or paste your key, and Plan my day runs on your own account. The key stays locked on this device, out of reach of the page."
      >
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void connect()} disabled={busy}>
          {busy && !pasting ? (
            <LoaderCircle aria-hidden="true" className={styles.spin} />
          ) : (
            <KeyRound aria-hidden="true" />
          )}
          Connect
        </button>
      </Row>
      <div className={styles.paste}>
        <button
          type="button"
          className={styles.linkButton}
          aria-expanded={pasting}
          onClick={() => {
            setPasting(!pasting);
            setProblem(null);
          }}
        >
          {pasting ? 'Cancel' : 'Paste an API key instead'}
        </button>
        <AnimatePresence initial={false}>
          {pasting && (
            <motion.form
              key="paste"
              onSubmit={(event) => void submitKey(event)}
              className={styles.pasteForm}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <label className="visually-hidden" htmlFor="openrouter-key">
                OpenRouter key
              </label>
              <input
                id="openrouter-key"
                className="input"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="sk-or-…"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                aria-invalid={problem ? true : undefined}
                aria-describedby={problem ? 'openrouter-key-problem' : undefined}
              />
              <button type="submit" className="btn btn-sm" disabled={busy || draft.trim().length < 10}>
                {busy ? 'Checking…' : 'Save'}
              </button>
              {problem && (
                <p id="openrouter-key-problem" className={styles.problem} role="alert">
                  {problem}
                </p>
              )}
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
