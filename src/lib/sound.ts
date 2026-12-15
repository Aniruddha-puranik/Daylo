/** Short UI sounds synthesized with Web Audio, so there are no audio files to load. */

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let context: AudioContext | null = null;

export function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
  return context;
}

function bell(ctx: AudioContext, frequency: number, at: number, length: number, volume: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(ctx.destination);
  for (const [ratio, level] of [
    [1, 1],
    [2.76, 0.3],
    [5.4, 0.1],
  ] as const) {
    const osc = ctx.createOscillator();
    const partial = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency * ratio;
    partial.gain.value = level;
    osc.connect(partial).connect(gain);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
}

/** A soft two-note chime for the end of a focus block. */
export function playChime(): void {
  const ctx = audioContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  bell(ctx, 659.25, t, 1.6, 0.18);
  bell(ctx, 880, t + 0.28, 2.2, 0.14);
}

/** A quiet tick for completing a task. */
export function playTick(): void {
  const ctx = audioContext();
  if (!ctx) return;
  bell(ctx, 1318.5, ctx.currentTime + 0.01, 0.35, 0.06);
}

/** A gentle swell marking each breathing phase. */
export function playBreathCue(rising: boolean): void {
  const ctx = audioContext();
  if (!ctx) return;
  bell(ctx, rising ? 392 : 329.63, ctx.currentTime + 0.01, 1.2, 0.07);
}

/** A low singing-bowl bell that rings out slowly, to open and close a meditation. */
export function playBell(): void {
  const ctx = audioContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  bell(ctx, 196, t, 6.5, 0.22);
  bell(ctx, 293.66, t + 0.02, 5, 0.06);
}
