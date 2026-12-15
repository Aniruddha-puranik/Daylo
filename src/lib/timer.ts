/**
 * Focus timer state. Time is tracked as an end timestamp, not a ticking counter, so it stays exact when the tab
 * sleeps in the background or the page reloads.
 */

export type TimerMode = 'focus' | 'short' | 'long';
export type TimerStatus = 'idle' | 'running' | 'paused';

export type TimerState = {
  mode: TimerMode;
  status: TimerStatus;
  /** When running: the instant the block ends. */
  endsAt: number | null;
  /** When idle or paused: milliseconds left. */
  remaining: number;
  /** Length of the current block in milliseconds. */
  total: number;
  /** Focus blocks finished since the last long break. */
  streak: number;
  taskId: string | null;
  startedAt: number | null;
};

export type Durations = { focus: number; short: number; long: number };

export const LONG_BREAK_EVERY = 4;

export function durationOf(mode: TimerMode, durations: Durations): number {
  return durations[mode] * 60_000;
}

export function initialTimer(durations: Durations, mode: TimerMode = 'focus'): TimerState {
  const total = durationOf(mode, durations);
  return { mode, status: 'idle', endsAt: null, remaining: total, total, streak: 0, taskId: null, startedAt: null };
}

export function remainingAt(state: TimerState, now: number): number {
  if (state.status === 'running' && state.endsAt !== null) return Math.max(0, state.endsAt - now);
  return state.remaining;
}

export function start(state: TimerState, now: number): TimerState {
  if (state.status === 'running') return state;
  return { ...state, status: 'running', endsAt: now + state.remaining, startedAt: state.startedAt ?? now };
}

export function pause(state: TimerState, now: number): TimerState {
  if (state.status !== 'running') return state;
  return { ...state, status: 'paused', remaining: remainingAt(state, now), endsAt: null };
}

export function switchMode(state: TimerState, mode: TimerMode, durations: Durations): TimerState {
  const total = durationOf(mode, durations);
  return { ...state, mode, status: 'idle', endsAt: null, remaining: total, total, startedAt: null };
}

export function reset(state: TimerState, durations: Durations): TimerState {
  return switchMode(state, state.mode, durations);
}

/** After a block ends: focus → break (long every fourth), break → focus. The next block waits for the user. */
export function advance(state: TimerState, durations: Durations): TimerState {
  if (state.mode === 'focus') {
    const streak = state.streak + 1;
    const next = streak >= LONG_BREAK_EVERY ? 'long' : 'short';
    return { ...switchMode(state, next, durations), streak: next === 'long' ? 0 : streak };
  }
  return switchMode(state, 'focus', durations);
}

/** Minutes actually spent, for logging a block that was ended early. */
export function elapsedMinutes(state: TimerState, now: number): number {
  return (state.total - remainingAt(state, now)) / 60_000;
}

export function formatClock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
