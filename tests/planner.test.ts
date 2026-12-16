// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localPlan, sanitizePlan, type PlanRequest } from '@/lib/planner';

vi.mock('server-only', () => ({}));

const task = (id: string, extra: Partial<PlanRequest['tasks'][number]> = {}) => ({
  id,
  title: `Task ${id}`,
  priority: 4,
  estimate: 30,
  dueTime: null,
  overdue: false,
  ...extra,
});

const request = (tasks: PlanRequest['tasks'], now = '09:05', until = '12:00'): PlanRequest => ({
  date: '2026-12-15',
  now,
  until,
  note: '',
  tasks,
});

describe('local planner', () => {
  it('keeps fixed tasks, orders the rest by urgency and skips around fixed blocks', () => {
    const plan = localPlan(
      request([
        task('low', { priority: 4 }),
        task('fixed', { dueTime: '09:30', estimate: 30 }),
        task('late', { overdue: true, priority: 3 }),
        task('urgent', { priority: 1 }),
      ]),
    );
    // 09:05 rounds up to 09:15; the overdue task would overlap the 09:30 fixed block, so it moves after it.
    expect(plan.blocks.map((block) => `${block.start} ${block.taskId}`)).toEqual([
      '09:30 fixed',
      '10:00 late',
      '10:30 urgent',
      '11:00 low',
    ]);
  });

  it('adds a break after 90 minutes and leaves out what does not fit', () => {
    const plan = localPlan(
      request(
        [1, 2, 3, 4, 5].map((n) => task(String(n), { estimate: 45 })),
        '09:00',
        '12:00',
      ),
    );
    expect(plan.blocks.map((block) => block.start)).toEqual(['09:00', '09:45', '10:40']);
    expect(plan.unplaced).toEqual(['Task 4', 'Task 5']);
  });

  it('drops unknown ids, duplicates and out-of-window times from an AI plan', () => {
    const plan = sanitizePlan(
      {
        summary: 'ok',
        blocks: [
          { taskId: 'a', title: 'A', start: '10:00', minutes: 30 },
          { taskId: 'a', title: 'A again', start: '11:00', minutes: 30 },
          { taskId: 'ghost', title: 'Made up', start: '09:30', minutes: 20 },
          { taskId: null, title: 'Too late', start: '18:00', minutes: 30 },
        ],
      },
      request([task('a'), task('b')]),
    );
    expect(plan.blocks).toEqual([
      { taskId: null, title: 'Made up', start: '09:30', minutes: 20 },
      { taskId: 'a', title: 'A', start: '10:00', minutes: 30 },
    ]);
    expect(plan.unplaced).toEqual(['Task b']);
  });

  it('slides overlapping AI blocks after the one before, and drops what no longer fits', () => {
    const plan = sanitizePlan(
      {
        summary: 'ok',
        blocks: [
          { taskId: null, title: 'Study', start: '09:00', minutes: 90 },
          { taskId: null, title: 'Water', start: '10:05', minutes: 5 },
          { taskId: null, title: 'Study', start: '10:15', minutes: 30 },
          { taskId: null, title: 'Long', start: '17:00', minutes: 60 },
          { taskId: null, title: 'Squeezed out', start: '17:30', minutes: 60 },
        ],
      },
      request([], '09:00', '18:00'),
    );
    expect(plan.blocks.map((block) => `${block.start} ${block.title}`)).toEqual([
      '09:00 Study',
      '10:30 Water',
      '10:35 Study',
      '17:00 Long',
    ]);
  });
});

describe('/api/plan', () => {
  const body = JSON.stringify(request([task('a')]));
  const call = async (init: { body?: string; headers?: Record<string, string> } = {}) => {
    const { POST } = await import('@/app/api/plan/route');
    const { NextRequest } = await import('next/server');
    return POST(
      new NextRequest('http://localhost:3000/api/plan', {
        method: 'POST',
        body: init.body ?? body,
        headers: {
          host: 'localhost:3000',
          'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250)}`,
          ...init.headers,
        },
      }),
    );
  };

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('refuses other sites and reports a missing key', async () => {
    expect((await call({ headers: { origin: 'https://evil.example' } })).status).toBe(403);
    vi.stubEnv('OPENROUTER_API_KEY', '');
    expect((await call()).status).toBe(503);
  });

  it('validates the request', async () => {
    expect((await call({ body: '{"date":"nope"}' })).status).toBe(400);
    expect((await call({ body: 'not json' })).status).toBe(400);
  });

  it('falls through models until one returns a valid plan, then sanitizes it', async () => {
    const reply = { summary: 'Morning sprint', blocks: [{ taskId: 'a', title: 'A', start: '10:00', minutes: 30 }] };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('busy', { status: 429 }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: 'not json at all' } }] }))
      .mockResolvedValueOnce(
        Response.json({ choices: [{ message: { content: '```json\n' + JSON.stringify(reply) + '\n```' } }] }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const response = await call();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ source: 'ai', summary: 'Morning sprint', blocks: [{ taskId: 'a' }] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('rate limits bursts from one client', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('busy', { status: 500 })));
    const statuses: number[] = [];
    for (let i = 0; i < 10; i += 1) statuses.push((await call({ headers: { 'x-forwarded-for': '10.9.9.9' } })).status);
    expect(statuses.slice(0, 8).every((status) => status === 502)).toBe(true);
    expect(statuses.slice(8)).toEqual([429, 429]);
  });
});
