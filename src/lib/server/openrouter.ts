import 'server-only';
import type { NextResponse } from 'next/server';
import { type NextRequest } from 'next/server';
import type { KeyInfo } from '@/lib/openrouter-connect';
import { KEY_COOKIE, seal, unseal } from './sealed-key';

/** The secret that seals users' keys. Without it, bringing your own key is switched off. */
export function cookieSecret(): string | null {
  const secret = process.env.KEY_COOKIE_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

/** The user's own key from their sealed cookie, if they connected one. */
export function userKey(request: NextRequest): string | null {
  const secret = cookieSecret();
  if (!secret) return null;
  return unseal(request.cookies.get(KEY_COOKIE)?.value, secret)?.key ?? null;
}

export function storeUserKey(response: NextResponse, key: string, secure: boolean): void {
  const secret = cookieSecret();
  if (!secret) throw new Error('KEY_COOKIE_SECRET is not set');
  response.cookies.set({
    name: KEY_COOKIE,
    value: seal({ key, connectedAt: Date.now() }, secret),
    httpOnly: true,
    secure,
    sameSite: 'strict',
    // Only the API routes ever receive it.
    path: '/api',
    maxAge: 60 * 60 * 24 * 365,
  });
}

export function clearUserKey(response: NextResponse): void {
  response.cookies.set({ name: KEY_COOKIE, value: '', httpOnly: true, sameSite: 'strict', path: '/api', maxAge: 0 });
}

/** Rejects requests made by other sites; only Daylo's own pages may use these routes. */
export function crossSite(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  return Boolean(origin && new URL(origin).host !== request.headers.get('host'));
}

/** Asks OpenRouter about a key. Null means OpenRouter rejected it; throws if OpenRouter could not be reached. */
export async function describeKey(key: string): Promise<KeyInfo | null> {
  const response = await fetch('https://openrouter.ai/api/v1/key', {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`OpenRouter answered ${response.status}`);
  const { data } = (await response.json()) as { data?: { label?: string; usage?: number; limit?: number | null } };
  return { label: data?.label ?? '', usage: data?.usage ?? 0, limit: data?.limit ?? null };
}
