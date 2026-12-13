import { describe, expect, it } from 'vitest';
import { computeTourLayout } from '../app/components/onboarding/tourSteps';
import { BREATHING_PATTERNS, breathingMomentAt, cycleSeconds, sessionSeconds } from '../lib/breathing';

const [box, relax] = BREATHING_PATTERNS;

describe('breathing patterns', () => {
  it('match the published timings', () => {
    expect(box.phases.map((phase) => phase.seconds)).toEqual([4, 4, 4, 4]);
    expect(relax.phases.map((phase) => phase.seconds)).toEqual([4, 7, 8]);
    expect(cycleSeconds(relax)).toBe(19);
    expect(sessionSeconds(box, 4)).toBe(64);
  });

  it('walks through each phase and round', () => {
    expect(breathingMomentAt(relax, 2, 0)).toMatchObject({ round: 0, phaseIndex: 0, secondsLeft: 4, done: false });
    expect(breathingMomentAt(relax, 2, 4.2)).toMatchObject({ round: 0, phaseIndex: 1, secondsLeft: 7 });
    expect(breathingMomentAt(relax, 2, 12)).toMatchObject({ round: 0, phaseIndex: 2, secondsLeft: 7 });
    expect(breathingMomentAt(relax, 2, 19.5)).toMatchObject({ round: 1, phaseIndex: 0, secondsLeft: 4 });
  });

  it('finishes after the last round', () => {
    expect(breathingMomentAt(box, 4, 64)).toMatchObject({ done: true, round: 3, secondsLeft: 0 });
    expect(breathingMomentAt(box, 4, -3)).toMatchObject({ round: 0, phaseIndex: 0, done: false });
  });
});

describe('tour layout', () => {
  const desktop = { width: 1280, height: 800 };
  const card = { width: 360, height: 180 };

  it('centres steps without a target', () => {
    const layout = computeTourLayout(null, desktop, card);
    expect(layout.spotlight).toBeNull();
    expect(layout.card).toEqual({ top: 310, left: 460, placement: 'center' });
  });

  it('highlights the whole target and puts the card below it when there is room', () => {
    const layout = computeTourLayout({ top: 100, left: 300, width: 500, height: 120 }, desktop, card);
    expect(layout.spotlight).toEqual({ top: 92, left: 292, width: 516, height: 136 });
    expect(layout.card.placement).toBe('bottom');
    expect(layout.card.top).toBe(242);
  });

  it('flips above a target near the bottom of the screen', () => {
    const layout = computeTourLayout({ top: 600, left: 300, width: 400, height: 120 }, desktop, card);
    expect(layout.card.placement).toBe('top');
    expect(layout.card.top + card.height).toBeLessThanOrEqual(592);
  });

  it('places the card beside a tall target', () => {
    const layout = computeTourLayout({ top: 40, left: 280, width: 600, height: 720 }, desktop, card);
    expect(layout.card.placement).toBe('right');
  });

  it('docks the card above the tab bar on phones', () => {
    const phone = { width: 375, height: 812 };
    const layout = computeTourLayout({ top: 100, left: 16, width: 343, height: 200 }, phone, {
      width: 351,
      height: 190,
    });
    expect(layout.card.placement).toBe('dock');
    expect(layout.card.top + 190).toBeLessThanOrEqual(812 - 76);
  });
});
