import 'server-only';

/**
 * Fixed-window rate limiting. Uses Upstash Redis when configured, which is shared by every serverless instance;
 * otherwise falls back to memory, which only limits per instance (fine locally, weak on serverless).
 */

type Result = { ok: boolean; remaining: number; resetIn: number };

const memory = new Map<string, { count: number; resetAt: number }>();

async function upstash(key: string, windowSeconds: number): Promise<number | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const response = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, String(windowSeconds), 'NX'],
      ]),
      signal: AbortSignal.timeout(2000),
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const [incr] = (await response.json()) as [{ result?: number }];
    return typeof incr?.result === 'number' ? incr.result : null;
  } catch {
    return null;
  }
}

export async function rateLimit(id: string, limit: number, windowSeconds: number): Promise<Result> {
  const now = Date.now();
  const bucket = Math.floor(now / (windowSeconds * 1000));
  const resetIn = (bucket + 1) * windowSeconds * 1000 - now;
  const key = `daylo:rl:${id}:${bucket}`;

  const shared = await upstash(key, windowSeconds);
  if (shared !== null) return { ok: shared <= limit, remaining: Math.max(0, limit - shared), resetIn };

  const entry = memory.get(id);
  if (!entry || entry.resetAt <= now) {
    memory.set(id, { count: 1, resetAt: now + resetIn });
    if (memory.size > 5000) {
      for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
    }
    return { ok: true, remaining: limit - 1, resetIn };
  }
  entry.count += 1;
  return { ok: entry.count <= limit, remaining: Math.max(0, limit - entry.count), resetIn: entry.resetAt - now };
}

export function clientId(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'local';
}
