/**
 * Remembers which free models answered recently, so the planner asks a working model first and leaves busy ones
 * alone for a while. Kept in memory: each server instance learns on its own, which is plenty for this.
 */

type Health = { okAt?: number; restUntil?: number };

/** How long a model that just answered stays at the front of the queue. */
const FRESH_MS = 10 * 60_000;

export type Outcome = 'ok' | 'busy' | 'slow' | 'failed';

/** How long to leave a model alone after each kind of failure. */
const REST_MS: Record<Exclude<Outcome, 'ok'>, number> = {
  busy: 2 * 60_000,
  slow: 60_000,
  failed: 5 * 60_000,
};

export class ModelHealth {
  private readonly health = new Map<string, Health>();

  constructor(private readonly now: () => number = Date.now) {}

  record(model: string, outcome: Outcome): void {
    const entry = this.health.get(model) ?? {};
    if (outcome === 'ok') {
      entry.okAt = this.now();
      entry.restUntil = undefined;
    } else {
      entry.restUntil = this.now() + REST_MS[outcome];
    }
    this.health.set(model, entry);
  }

  /** Recently successful models first (newest success first), then the rest in list order, resting ones last. */
  order<T extends string>(models: readonly T[]): T[] {
    const now = this.now();
    const rank = (model: T) => {
      const entry = this.health.get(model);
      if (entry?.restUntil && entry.restUntil > now) return 2;
      if (entry?.okAt && now - entry.okAt < FRESH_MS) return 0;
      return 1;
    };
    return models
      .map((model, index) => ({ model, index, rank: rank(model), okAt: this.health.get(model)?.okAt ?? 0 }))
      .sort((a, b) => a.rank - b.rank || (a.rank === 0 ? b.okAt - a.okAt : a.index - b.index))
      .map((entry) => entry.model);
  }
}
