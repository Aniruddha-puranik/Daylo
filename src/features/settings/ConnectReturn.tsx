'use client';

import { CircleAlert, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { finishConnect, takePending } from '@/lib/openrouter-connect';
import styles from './SettingsView.module.css';

/** OpenRouter sends people here after they approve Daylo; this finishes the connection and returns to Settings. */
export function ConnectReturn() {
  const router = useRouter();
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // Strict mode runs effects twice; the sign-in code only works once.
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const verifier = takePending(params.get('state'));
    // Take the one-time code out of the address bar and history straight away.
    window.history.replaceState(null, '', window.location.pathname);

    void (async () => {
      if (!code) return setProblem('OpenRouter did not send a sign-in code. You may have cancelled; nothing changed.');
      if (!verifier) {
        return setProblem('This sign-in was not started from this tab, so Daylo ignored it for your safety.');
      }
      const result = await finishConnect(code, verifier);
      if (!result.ok) return setProblem(result.message ?? 'Connecting failed. Please try again.');
      toast.show('OpenRouter connected. Plan my day now uses your account.');
      router.replace('/settings#ai');
    })();
  }, [router, toast]);

  return (
    <>
      <PageHeader eyebrow="Settings" title="OpenRouter" />
      <div className={styles.connect} role="status">
        {problem ? (
          <>
            <CircleAlert aria-hidden="true" />
            <p>{problem}</p>
            <Link href="/settings#ai" className="btn btn-primary">
              Back to Settings
            </Link>
          </>
        ) : (
          <>
            <LoaderCircle aria-hidden="true" className={styles.spin} />
            <p>Connecting your OpenRouter account…</p>
          </>
        )}
      </div>
    </>
  );
}
