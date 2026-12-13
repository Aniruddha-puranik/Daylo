export type BreathAction = 'inhale' | 'hold' | 'exhale' | 'rest';

export type BreathPhase = { action: BreathAction; seconds: number; cue: string };

export type BreathingPattern = {
  id: 'box' | 'relax';
  name: string;
  summary: string;
  benefit: string;
  phases: BreathPhase[];
};

export const BREATHING_PATTERNS: BreathingPattern[] = [
  {
    id: 'box',
    name: 'Box breathing',
    summary: '4 · 4 · 4 · 4',
    benefit: 'Steadies attention. Good before focused work or a hard conversation.',
    phases: [
      { action: 'inhale', seconds: 4, cue: 'Breathe in' },
      { action: 'hold', seconds: 4, cue: 'Hold' },
      { action: 'exhale', seconds: 4, cue: 'Breathe out' },
      { action: 'rest', seconds: 4, cue: 'Hold' },
    ],
  },
  {
    id: 'relax',
    name: '4-7-8 relaxing breath',
    summary: '4 · 7 · 8',
    benefit: 'A long, slow exhale that helps you unwind, especially in the evening.',
    phases: [
      { action: 'inhale', seconds: 4, cue: 'Breathe in through your nose' },
      { action: 'hold', seconds: 7, cue: 'Hold gently' },
      { action: 'exhale', seconds: 8, cue: 'Breathe out slowly' },
    ],
  },
];

export const ROUND_OPTIONS = ['4', '6', '8'] as const;
export type RoundsLabel = (typeof ROUND_OPTIONS)[number];

export function cycleSeconds(pattern: BreathingPattern): number {
  return pattern.phases.reduce((total, phase) => total + phase.seconds, 0);
}

export function sessionSeconds(pattern: BreathingPattern, rounds: number): number {
  return cycleSeconds(pattern) * rounds;
}

export type BreathingMoment = {
  /** Zero-based round currently in progress. */
  round: number;
  phaseIndex: number;
  phase: BreathPhase;
  /** Whole seconds left in this phase, counting down to 1. */
  secondsLeft: number;
  done: boolean;
};

/** Where a session is after `elapsedSeconds`. Pure, so the timer hook stays simple and testable. */
export function breathingMomentAt(pattern: BreathingPattern, rounds: number, elapsedSeconds: number): BreathingMoment {
  const total = sessionSeconds(pattern, rounds);
  if (elapsedSeconds >= total) {
    const last = pattern.phases.length - 1;
    return { round: rounds - 1, phaseIndex: last, phase: pattern.phases[last], secondsLeft: 0, done: true };
  }

  const elapsed = Math.max(0, elapsedSeconds);
  const round = Math.floor(elapsed / cycleSeconds(pattern));
  let intoCycle = elapsed - round * cycleSeconds(pattern);
  let phaseIndex = 0;
  while (intoCycle >= pattern.phases[phaseIndex].seconds) {
    intoCycle -= pattern.phases[phaseIndex].seconds;
    phaseIndex += 1;
  }
  const phase = pattern.phases[phaseIndex];
  return { round, phaseIndex, phase, secondsLeft: Math.ceil(phase.seconds - intoCycle), done: false };
}
