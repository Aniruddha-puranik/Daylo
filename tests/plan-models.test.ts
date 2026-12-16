import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Daylo only ever uses free OpenRouter models. This guards the list in the plan route against a paid one slipping in.
describe('AI planner models', () => {
  const source = readFileSync(resolve(process.cwd(), 'src/app/api/plan/route.ts'), 'utf8');
  const list = /const MODELS = \[([\s\S]*?)\]/.exec(source)?.[1] ?? '';
  const models = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1] ?? '');

  it('has models to try', () => {
    expect(models.length).toBeGreaterThan(0);
  });

  it('uses only free models', () => {
    for (const model of models) expect(model === 'openrouter/free' || model.endsWith(':free')).toBe(true);
  });
});
