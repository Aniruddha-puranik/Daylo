import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { keyHash, looksLikeKey, maskKey, unseal, KEY_COOKIE } from '@/lib/server/sealed-key';
import type { KeyInfo, KeyStatus } from '@/lib/openrouter-connect';
import { clearUserKey, cookieSecret, crossSite, describeKey, storeUserKey } from '@/lib/server/openrouter';
import { clientId, rateLimit } from '@/lib/server/rate-limit';

/**
 * The user's own OpenRouter key: GET reports whether one is connected, POST connects one (from OpenRouter's sign-in
 * flow or pasted), DELETE forgets it. The key is never returned to the page and never logged.
 */

const NO_STORE = { 'Cache-Control': 'no-store' };

const error = (status: number, code: string, message: string) =>
  NextResponse.json({ error: code, message }, { status, headers: NO_STORE });

const connectSchema = z.union([
  z.object({ code: z.string().min(8).max(512), verifier: z.string().min(43).max(128) }),
  z.object({ key: z.string().trim().min(10).max(300) }),
]);

export async function GET(request: NextRequest) {
  const secret = cookieSecret();
  if (!secret) return NextResponse.json({ available: false } satisfies KeyStatus, { headers: NO_STORE });
  const sealed = unseal(request.cookies.get(KEY_COOKIE)?.value, secret);
  if (!sealed)
    return NextResponse.json({ available: true, connected: false } satisfies KeyStatus, { headers: NO_STORE });

  let info: KeyInfo | null = null;
  let valid = true;
  try {
    info = await describeKey(sealed.key);
    valid = info !== null;
  } catch {
    // OpenRouter unreachable: still connected, details unknown.
  }
  const status: KeyStatus = {
    available: true,
    connected: true,
    masked: maskKey(sealed.key),
    connectedAt: sealed.connectedAt,
    info,
    valid,
    settingsUrl: `https://openrouter.ai/keys/${keyHash(sealed.key)}`,
  };
  return NextResponse.json(status, { headers: NO_STORE });
}

export async function POST(request: NextRequest) {
  if (crossSite(request)) return error(403, 'forbidden', 'Cross-site requests are not allowed.');
  if (!cookieSecret()) return error(503, 'not_configured', 'This server does not support your own key.');

  const limit = await rateLimit(`connect:${clientId(request.headers)}`, 10, 60);
  if (!limit.ok) return error(429, 'rate_limited', 'Too many attempts. Try again in a minute.');

  const parsed = connectSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error(400, 'bad_request', 'That request is not valid.');

  let key: string;
  if ('code' in parsed.data) {
    // Finish OpenRouter's sign-in: trade the one-time code (plus the PKCE verifier only this browser knows) for a key.
    try {
      const response = await fetch('https://openrouter.ai/api/v1/auth/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: parsed.data.code,
          code_verifier: parsed.data.verifier,
          code_challenge_method: 'S256',
        }),
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      const body = (await response.json().catch(() => ({}))) as { key?: string };
      if (!response.ok || !body.key) {
        return error(400, 'code_rejected', 'OpenRouter did not accept that sign-in. Please try connecting again.');
      }
      key = body.key;
    } catch {
      return error(502, 'unreachable', 'Could not reach OpenRouter. Check your connection and try again.');
    }
  } else {
    key = parsed.data.key;
    if (!looksLikeKey(key)) return error(400, 'bad_key', 'That does not look like an OpenRouter key (sk-or-…).');
    try {
      if (!(await describeKey(key))) return error(400, 'bad_key', 'OpenRouter did not recognise that key.');
    } catch {
      return error(502, 'unreachable', 'Could not reach OpenRouter to check the key. Try again shortly.');
    }
  }

  const response = NextResponse.json({ ok: true, masked: maskKey(key) }, { headers: NO_STORE });
  storeUserKey(response, key, request.nextUrl.protocol === 'https:');
  return response;
}

export async function DELETE(request: NextRequest) {
  if (crossSite(request)) return error(403, 'forbidden', 'Cross-site requests are not allowed.');
  const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
  clearUserKey(response);
  return response;
}
