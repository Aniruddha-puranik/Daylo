/**
 * Short UI sounds. Each is a small file synthesized from scratch by scripts/sounds/make_sounds.py (a struck bar, a
 * kalimba figure, a singing bowl…). Files are fetched once in the background and decoded on first use; until one is
 * ready, or if it cannot be loaded, a simple tone is synthesized live instead.
 */
import soundFiles from './sound-files.json';

type UiSound = keyof typeof soundFiles.ui;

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

const bytes = new Map<UiSound, Promise<ArrayBuffer | null>>();
const buffers = new Map<UiSound, AudioBuffer>();

function download(name: UiSound): Promise<ArrayBuffer | null> {
  let pending = bytes.get(name);
  if (!pending) {
    pending = fetch(soundFiles.ui[name])
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .catch(() => null);
    bytes.set(name, pending);
    void pending.then((data) => data || bytes.delete(name));
  }
  return pending;
}

/** Fetches the UI sounds in the background (no audio device needed), so the first chime plays at once. */
export function warmSounds(): void {
  (Object.keys(soundFiles.ui) as UiSound[]).forEach((name) => void download(name));
}

async function decoded(ctx: AudioContext, name: UiSound): Promise<AudioBuffer | null> {
  const ready = buffers.get(name);
  if (ready) return ready;
  const data = await download(name);
  if (!data) return null;
  try {
    const buffer = await ctx.decodeAudioData(data.slice(0));
    buffers.set(name, buffer);
    return buffer;
  } catch {
    return null;
  }
}

/** Plays a UI sound file, or the synthesized stand-in if the file is not available. */
function playSample(name: UiSound, volume: number, fallback: (ctx: AudioContext) => void): void {
  const ctx = audioContext();
  if (!ctx) return;
  const asked = ctx.currentTime;
  void decoded(ctx, name).then((buffer) => {
    // Too late to still feel like a response to what happened: skip rather than chime out of the blue.
    if (ctx.currentTime - asked > 1.5) return;
    if (!buffer) return fallback(ctx);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(ctx.destination);
    source.start(ctx.currentTime + 0.005);
  });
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

/** A soft two-note chime (struck vibraphone bars) for the end of a focus block. */
export function playChime(): void {
  playSample('chime', 0.45, (ctx) => {
    const t = ctx.currentTime + 0.02;
    bell(ctx, 659.25, t, 1.6, 0.18);
    bell(ctx, 880, t + 0.28, 2.2, 0.14);
  });
}

/** A quiet wooden tock for completing a task. */
export function playTick(): void {
  playSample('tick', 0.3, (ctx) => bell(ctx, 1318.5, ctx.currentTime + 0.01, 0.35, 0.06));
}

/** A gentle rising kalimba figure for a reminder, when Daylo is open. */
export function playNotify(): void {
  playSample('notify', 0.5, (ctx) => {
    const t = ctx.currentTime + 0.02;
    [523.25, 659.25, 783.99].forEach((f, i) => bell(ctx, f, t + i * 0.13, 0.9, 0.1));
  });
}

/** A soft breath of air marking each breathing phase: rising to breathe in, falling to breathe out. */
export function playBreathCue(rising: boolean): void {
  playSample(rising ? 'breath-in' : 'breath-out', 0.3, (ctx) =>
    bell(ctx, rising ? 392 : 329.63, ctx.currentTime + 0.01, 1.2, 0.07),
  );
}

/** A struck singing bowl that rings out slowly, to open and close a meditation. */
export function playBell(): void {
  playSample('bowl', 0.65, (ctx) => {
    const t = ctx.currentTime + 0.02;
    bell(ctx, 196, t, 6.5, 0.22);
    bell(ctx, 293.66, t + 0.02, 5, 0.06);
  });
}
