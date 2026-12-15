/**
 * Connecting a person's own OpenRouter account (OAuth with PKCE). The browser never stores the key: the server trades
 * the sign-in code for it and keeps it in a sealed, script-proof cookie. See src/lib/server/sealed-key.ts.
 */

export type KeyInfo = { label: string; usage: number; limit: number | null };

export type KeyStatus =
  | { available: false }
  | { available: true; connected: false }
  | {
      available: true;
      connected: true;
      masked: string;
      connectedAt: number;
      /** Null when OpenRouter could not be reached just now. */
      info: KeyInfo | null;
      /** False when OpenRouter says the key was revoked or is invalid. */
      valid: boolean;
      settingsUrl: string;
    };

/** Where OpenRouter sends people back after they approve Daylo. */
export const CALLBACK_PATH = '/settings/connect';

const PENDING = 'daylo-openrouter-pending';

/** A spending cap suggested on OpenRouter's approval screen, in US dollars. People can change it there. */
const SUGGESTED_LIMIT = 5;

function base64url(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomToken(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** S256 code challenge: base64url(SHA-256(verifier)), as RFC 7636 defines it. */
export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/** Builds the OpenRouter approval URL and remembers the verifier for this tab only. */
export async function connectUrl(origin: string): Promise<string> {
  const verifier = randomToken(32);
  const state = randomToken(16);
  sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state }));
  const params = new URLSearchParams({
    callback_url: `${origin}${CALLBACK_PATH}`,
    code_challenge: await codeChallenge(verifier),
    code_challenge_method: 'S256',
    key_label: 'Daylo',
    limit: String(SUGGESTED_LIMIT),
    state,
  });
  return `https://openrouter.ai/auth?${params}`;
}

/** Takes the verifier for a returning sign-in, once. Null if the state does not match what this tab started. */
export function takePending(state: string | null): string | null {
  const raw = sessionStorage.getItem(PENDING);
  sessionStorage.removeItem(PENDING);
  if (!raw) return null;
  try {
    const pending = JSON.parse(raw) as { verifier?: string; state?: string };
    return pending.verifier && pending.state && pending.state === state ? pending.verifier : null;
  } catch {
    return null;
  }
}

async function call(method: 'POST' | 'DELETE', body?: unknown): Promise<{ ok: boolean; message?: string }> {
  try {
    const response = await fetch('/api/openrouter', {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await response.json().catch(() => ({}))) as { message?: string };
    return { ok: response.ok, message: data.message };
  } catch {
    return { ok: false, message: 'Could not reach Daylo. Check your connection and try again.' };
  }
}

export const finishConnect = (code: string, verifier: string) => call('POST', { code, verifier });
export const saveKey = (key: string) => call('POST', { key });
export const disconnect = () => call('DELETE');

export async function fetchKeyStatus(): Promise<KeyStatus | null> {
  try {
    const response = await fetch('/api/openrouter', { cache: 'no-store' });
    return response.ok ? ((await response.json()) as KeyStatus) : null;
  } catch {
    return null;
  }
}
