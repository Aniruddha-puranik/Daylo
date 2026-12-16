import { ModelHealth } from '@/lib/server/model-health';

const MODELS = ['a:free', 'b:free', 'c:free', 'openrouter/free'] as const;

describe('free model ordering', () => {
  it('keeps the list order when nothing is known', () => {
    expect(new ModelHealth().order(MODELS)).toEqual(MODELS);
  });

  it('asks the most recently working model first and rests busy ones', () => {
    let now = 0;
    const health = new ModelHealth(() => now);
    health.record('a:free', 'busy');
    health.record('c:free', 'ok');
    now = 1000;
    health.record('b:free', 'ok');
    expect(health.order(MODELS)).toEqual(['b:free', 'c:free', 'openrouter/free', 'a:free']);
  });

  it('brings a rested model back once its break is over', () => {
    let now = 0;
    const health = new ModelHealth(() => now);
    health.record('a:free', 'busy');
    expect(health.order(MODELS)[0]).toBe('b:free');
    now = 3 * 60_000;
    expect(health.order(MODELS)[0]).toBe('a:free');
  });

  it('forgets old successes', () => {
    let now = 0;
    const health = new ModelHealth(() => now);
    health.record('c:free', 'ok');
    now = 11 * 60_000;
    expect(health.order(MODELS)).toEqual(MODELS);
  });
});
