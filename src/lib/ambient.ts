/**
 * Relaxing soundscapes. Each one is a seamless loop synthesized from scratch by scripts/sounds/make_sounds.py (no
 * recordings to license), fetched only when first chosen and cached for offline use by the service worker.
 *
 * Every file holds its loop plus the loop's first few seconds again. Copies are started one loop length apart and
 * crossfaded over that repeated stretch, so the two copies play identical audio while they overlap: no seam, even
 * though MP3 adds a little padding. If a file cannot be loaded (offline before it was ever played), a gentle pad is
 * synthesized live instead.
 */
import soundFiles from './sound-files.json';

export type SoundscapeId = 'pad' | 'rain' | 'waves' | 'forest' | 'stream' | 'fire' | 'night' | 'bowls';

export const SOUNDSCAPES: { id: SoundscapeId; name: string; description: string }[] = [
  { id: 'pad', name: 'Calm drift', description: 'Warm, slowly shifting chords' },
  { id: 'rain', name: 'Soft rain', description: 'Rain on a window, and a dripping gutter' },
  { id: 'waves', name: 'Ocean waves', description: 'Waves rolling in and drawing back over sand' },
  { id: 'forest', name: 'Forest', description: 'Birdsong and wind in the leaves' },
  { id: 'stream', name: 'Stream', description: 'Water bubbling over stones' },
  { id: 'fire', name: 'Fireplace', description: 'A crackling log fire' },
  { id: 'night', name: 'Summer night', description: 'Crickets, a light breeze and a far-off owl' },
  { id: 'bowls', name: 'Singing bowls', description: 'Bowls ringing out in a quiet hall' },
];

type LoopFile = { file: string; loop: number };
const FILES = soundFiles.ambient as Record<SoundscapeId, LoopFile>;
/** Seconds of each file repeated after its loop, used for the crossfade. */
const TAIL = soundFiles.tail;
/** How far ahead copies are scheduled: over a minute, so background-tab timer throttling never leaves a gap. */
const SCHEDULE_AHEAD = 75;

const FADE_SECONDS = 2;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

function audioContextClass(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
}

export function isAmbientSupported(): boolean {
  return Boolean(audioContextClass());
}

const downloads = new Map<SoundscapeId, Promise<ArrayBuffer | null>>();

/** Starts downloading a soundscape (for example when it is picked), so it is ready when the session begins. */
export function preloadSoundscape(id: SoundscapeId): Promise<ArrayBuffer | null> {
  let download = downloads.get(id);
  if (!download) {
    download = fetch(FILES[id].file)
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .catch(() => null);
    downloads.set(id, download);
    // A failed download may succeed later (back online), so it is not remembered.
    void download.then((bytes) => bytes || downloads.delete(id));
  }
  return download;
}

async function loadBuffer(context: AudioContext, id: SoundscapeId): Promise<AudioBuffer | null> {
  const bytes = await preloadSoundscape(id);
  if (!bytes) return null;
  try {
    // decodeAudioData takes ownership of the bytes, so it gets a copy.
    return await context.decodeAudioData(bytes.slice(0));
  } catch {
    return null;
  }
}

export class AmbientPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private timers: number[] = [];
  private volume = 0.5;
  current: SoundscapeId | null = null;

  /** Bumped by every play/stop/dispose, so a play() still waiting for the audio device knows it was superseded. */
  private generation = 0;

  async play(id: SoundscapeId): Promise<void> {
    const AudioContextClass = audioContextClass();
    if (!AudioContextClass) return;
    if (this.current) this.stopSources(0.6);

    const generation = ++this.generation;
    const context = (this.context ??= new AudioContextClass());
    try {
      await context.resume();
    } catch {
      return;
    }
    // Stopped, disposed or replaced while we waited: do nothing.
    if (generation !== this.generation || this.context !== context) return;
    this.current = id;

    const buffer = await loadBuffer(context, id);
    if (generation !== this.generation || this.context !== context) return;

    const master = context.createGain();
    master.gain.setValueAtTime(0, context.currentTime);
    master.gain.linearRampToValueAtTime(this.volume, context.currentTime + FADE_SECONDS);
    master.connect(context.destination);
    this.master = master;

    if (buffer) this.loop(context, master, buffer, FILES[id].loop);
    else this.buildFallbackPad(context, master);
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.1);
    }
  }

  stop(): void {
    this.generation += 1;
    this.stopSources(FADE_SECONDS);
    this.current = null;
  }

  /** Stops playback and releases the audio device. */
  dispose(): void {
    this.generation += 1;
    this.stopSources(0);
    this.current = null;
    const context = this.context;
    this.context = null;
    void context?.close().catch(() => undefined);
  }

  private stopSources(fadeSeconds: number): void {
    const { context, master } = this;
    this.timers.forEach((id) => window.clearInterval(id));
    this.timers = [];
    if (!context || !master) return;
    const endAt = context.currentTime + fadeSeconds;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setValueAtTime(master.gain.value, context.currentTime);
    master.gain.linearRampToValueAtTime(0, endAt);
    this.sources.forEach((source) => {
      try {
        source.stop(endAt + 0.05);
      } catch {
        // Already stopped.
      }
    });
    window.setTimeout(() => master.disconnect(), (fadeSeconds + 0.1) * 1000);
    this.sources = [];
    this.master = null;
  }

  /** Plays copies of the file one loop apart, each fading in and out across the repeated tail. */
  private loop(context: AudioContext, output: GainNode, buffer: AudioBuffer, loopSeconds: number): void {
    const tail = Math.min(TAIL, Math.max(0, buffer.duration - loopSeconds));
    let next = context.currentTime + 0.05;
    let first = true;
    const queue = () => {
      while (next < context.currentTime + SCHEDULE_AHEAD) {
        const at = next;
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        source.connect(gain).connect(output);
        if (first || tail === 0) gain.gain.setValueAtTime(1, at);
        else {
          gain.gain.setValueAtTime(0, at);
          gain.gain.linearRampToValueAtTime(1, at + tail);
        }
        gain.gain.setValueAtTime(1, at + loopSeconds);
        if (tail > 0) gain.gain.linearRampToValueAtTime(0, at + loopSeconds + tail);
        source.start(at);
        source.stop(at + loopSeconds + tail + 0.05);
        source.onended = () => {
          this.sources = this.sources.filter((item) => item !== source);
          gain.disconnect();
        };
        this.sources.push(source);
        first = false;
        next += loopSeconds;
      }
    };
    queue();
    this.timers.push(window.setInterval(queue, 5000));
  }

  /** Offline and never downloaded: two soft detuned chords, synthesized live. */
  private buildFallbackPad(context: AudioContext, output: GainNode): void {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    const level = context.createGain();
    level.gain.value = 0.11;
    filter.connect(level).connect(output);
    for (const frequency of [110, 164.81, 246.94, 277.18, 329.63]) {
      for (const detune of [-4, 4]) {
        const oscillator = context.createOscillator();
        oscillator.type = 'triangle';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = detune;
        oscillator.connect(filter);
        oscillator.start();
        this.sources.push(oscillator);
      }
    }
  }
}
