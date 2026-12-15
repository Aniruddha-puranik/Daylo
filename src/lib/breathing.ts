export type BreathAction = 'inhale' | 'hold' | 'exhale' | 'rest';
export type BreathPhase = { action: BreathAction; seconds: number; cue: string };

export type BreathingPattern = {
  id: 'box' | 'relax' | 'coherent';
  name: string;
  rhythm: string;
  benefit: string;
  phases: BreathPhase[];
};

export const BREATHING_PATTERNS: BreathingPattern[] = [
  {
    id: 'coherent',
    name: 'Coherent breathing',
    rhythm: '5 in · 5 out',
    benefit: 'Slow, even breaths. A reset you can use any time of day.',
    phases: [
      { action: 'inhale', seconds: 5, cue: 'Breathe in' },
      { action: 'exhale', seconds: 5, cue: 'Breathe out' },
    ],
  },
  {
    id: 'box',
    name: 'Box breathing',
    rhythm: '4 · 4 · 4 · 4',
    benefit: 'Steadies attention before focused work or a hard conversation.',
    phases: [
      { action: 'inhale', seconds: 4, cue: 'Breathe in' },
      { action: 'hold', seconds: 4, cue: 'Hold' },
      { action: 'exhale', seconds: 4, cue: 'Breathe out' },
      { action: 'rest', seconds: 4, cue: 'Hold' },
    ],
  },
  {
    id: 'relax',
    name: '4-7-8 breath',
    rhythm: '4 · 7 · 8',
    benefit: 'A long, slow exhale that helps you unwind, especially in the evening.',
    phases: [
      { action: 'inhale', seconds: 4, cue: 'Breathe in through your nose' },
      { action: 'hold', seconds: 7, cue: 'Hold gently' },
      { action: 'exhale', seconds: 8, cue: 'Breathe out slowly' },
    ],
  },
];

export const SESSION_MINUTES = [1, 3, 5] as const;

export function cycleSeconds(pattern: BreathingPattern): number {
  return pattern.phases.reduce((total, phase) => total + phase.seconds, 0);
}

/** Whole rounds that fit in roughly `minutes` (at least two). */
export function roundsFor(pattern: BreathingPattern, minutes: number): number {
  return Math.max(2, Math.round((minutes * 60) / cycleSeconds(pattern)));
}

export type BreathingMoment = {
  round: number;
  phaseIndex: number;
  phase: BreathPhase;
  /** Whole seconds left in this phase, counting down to 1. */
  secondsLeft: number;
  done: boolean;
};

/** Where a session is after `elapsed` seconds. Pure, so the hook stays simple and testable. */
export function momentAt(pattern: BreathingPattern, rounds: number, elapsed: number): BreathingMoment {
  const cycle = cycleSeconds(pattern);
  if (elapsed >= cycle * rounds) {
    const last = pattern.phases.length - 1;
    return { round: rounds - 1, phaseIndex: last, phase: pattern.phases[last]!, secondsLeft: 0, done: true };
  }
  const time = Math.max(0, elapsed);
  const round = Math.floor(time / cycle);
  let into = time - round * cycle;
  let phaseIndex = 0;
  while (into >= pattern.phases[phaseIndex]!.seconds) {
    into -= pattern.phases[phaseIndex]!.seconds;
    phaseIndex += 1;
  }
  const phase = pattern.phases[phaseIndex]!;
  return { round, phaseIndex, phase, secondsLeft: Math.ceil(phase.seconds - into), done: false };
}
