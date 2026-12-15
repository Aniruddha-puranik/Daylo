import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * A user's own OpenRouter key, sealed for storage in their browser.
 *
 * OpenRouter's guidance is never to keep a key where page scripts can read it (localStorage, IndexedDB, plain
 * cookies). Daylo has no accounts or database, so the key lives on the user's device in an HttpOnly cookie that
 * scripts cannot touch, encrypted with a server secret (AES-256-GCM) so the cookie file alone is useless too.
 */

export const KEY_COOKIE = 'daylo-openrouter';

/** Version prefix, so the format can change later without misreading old cookies. */
const VERSION = 'v1';

type Sealed = { key: string; connectedAt: number };

function secretKey(secret: string): Buffer {
  return createHash('sha256').update(secret).digest();
}

export function seal(value: Sealed, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secretKey(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return `${VERSION}.${Buffer.concat([iv, body, cipher.getAuthTag()]).toString('base64url')}`;
}

/** Returns null for anything tampered with, sealed with another secret, or malformed. */
export function unseal(token: string | undefined, secret: string): Sealed | null {
  if (!token?.startsWith(`${VERSION}.`)) return null;
  try {
    const raw = Buffer.from(token.slice(VERSION.length + 1), 'base64url');
    if (raw.length < 12 + 16 + 1) return null;
    const decipher = createDecipheriv('aes-256-gcm', secretKey(secret), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(raw.length - 16));
    const text = Buffer.concat([decipher.update(raw.subarray(12, raw.length - 16)), decipher.final()]).toString('utf8');
    const value = JSON.parse(text) as Partial<Sealed>;
    return typeof value.key === 'string' && typeof value.connectedAt === 'number'
      ? { key: value.key, connectedAt: value.connectedAt }
      : null;
  } catch {
    return null;
  }
}

/** Enough of a key to recognise it, never enough to use it: "sk-or-…4f2a". */
export function maskKey(key: string): string {
  return `${key.slice(0, 6)}…${key.slice(-4)}`;
}

/** OpenRouter links to a key's settings and activity pages by the SHA-256 of the key. */
export function keyHash(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** OpenRouter keys look like "sk-or-v1-" followed by hex; anything wildly different is a paste mistake. */
export function looksLikeKey(value: string): boolean {
  return /^sk-or-[A-Za-z0-9_-]{20,200}$/.test(value);
}
