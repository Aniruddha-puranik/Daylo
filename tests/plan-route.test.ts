// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const BODY = {
  date: '2026-12-16',
  now: '09:00',
  until: '23:00',
  note: '2 hours of study, water reminders',
  tasks: [],
};

const request = () =>
  new NextRequest('http://localhost/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', host: 'localhost' },
    body: JSON.stringify(BODY),
  });

const reply = (blocks: unknown[]) =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ summary: 'ok', blocks }) } }] }), {
    status: 200,
  });

const busy = () => new Response(JSON.stringify({ error: { message: 'Provider returned error' } }), { status: 429 });

describe('/api/plan with free models', () => {
  beforeEach(() => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key-not-real');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('moves straight on from busy models and returns the first valid plan', async () => {
    const models: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        const { model } = JSON.parse(String(init.body)) as { model: string };
        models.push(model);
        if (models.length < 3) return busy();
        return reply([
          { taskId: null, title: 'Study', start: '10:00', minutes: 60 },
          { taskId: null, title: 'Drink a glass of water (250 ml)', start: '11:00', minutes: 5 },
        ]);
      }),
    );
    const { POST } = await import('@/app/api/plan/route');
    const started = Date.now();
    const response = await POST(request());
    const plan = (await response.json()) as { source: string; blocks: unknown[] };
    expect(response.status).toBe(200);
    expect(plan.source).toBe('ai');
    expect(plan.blocks).toHaveLength(2);
    expect(models).toHaveLength(3);
    expect(models.every((model) => model === 'openrouter/free' || model.endsWith(':free'))).toBe(true);
    // Busy models are skipped at once, not after a timeout.
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it('starts the next model while a slow one is still thinking', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => {
        calls++;
        if (calls === 1) {
          // Never answers until cancelled.
          return new Promise((_, reject) =>
            init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
          );
        }
        return Promise.resolve(reply([{ taskId: null, title: 'Study', start: '10:00', minutes: 90 }]));
      }),
    );
    const { POST } = await import('@/app/api/plan/route');
    const pending = POST(request());
    await vi.advanceTimersByTimeAsync(8_000);
    const response = await pending;
    vi.useRealTimers();
    expect(response.status).toBe(200);
    expect(calls).toBe(2);
  });

  it('explains why when every model fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => busy()),
    );
    const { POST } = await import('@/app/api/plan/route');
    const response = await POST(request());
    const body = (await response.json()) as { error: string; attempts: string[] };
    expect(response.status).toBe(502);
    expect(body.error).toBe('unavailable');
    expect(body.attempts.length).toBeGreaterThan(3);
    expect(body.attempts[0]).toContain('HTTP 429');
  });
});
