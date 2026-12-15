/**
 * Relaxing soundscapes synthesized with Web Audio: no audio files to download or license,
 * seamless looping, and nothing plays until the user presses play.
 */

export type SoundscapeId = 'pad' | 'rain' | 'waves';

export const SOUNDSCAPES: { id: SoundscapeId; name: string; description: string }[] = [
  { id: 'pad', name: 'Calm drift', description: 'Warm, slowly shifting chords' },
  { id: 'rain', name: 'Soft rain', description: 'Gentle rainfall on a window' },
  { id: 'waves', name: 'Ocean waves', description: 'Slow swells rolling in' },
];

const FADE_SECONDS = 2;
const NOISE_SECONDS = 4;

/** Two chords the pad drifts between (A major 9 and F♯ minor 9), voiced low and open. */
const PAD_CHORDS = [
  [110, 164.81, 246.94, 277.18, 329.63],
  [92.5, 138.59, 220, 277.18, 329.63],
];
const CHORD_SECONDS = 14;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

function audioContextClass(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
}

export function isAmbientSupported(): boolean {
  return Boolean(audioContextClass());
}

/** A looping buffer of pink ("rain") or brown ("waves") noise. */
function noiseBuffer(context: AudioContext, color: 'pink' | 'brown'): AudioBuffer {
  const length = context.sampleRate * NOISE_SECONDS;
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    // prettier-ignore
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      if (color === 'brown') {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else {
        // Paul Kellet's pink noise filter.
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }
  }
  return buffer;
}

/** Slow sine LFO that moves `target` around its current value by ±depth. */
function addLfo(context: AudioContext, target: AudioParam, rate: number, depth: number): OscillatorNode {
  const lfo = context.createOscillator();
  const amount = context.createGain();
  lfo.frequency.value = rate;
  amount.gain.value = depth;
  lfo.connect(amount).connect(target);
  lfo.start();
  return lfo;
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

    const master = context.createGain();
    master.gain.setValueAtTime(0, context.currentTime);
    master.gain.linearRampToValueAtTime(this.volume, context.currentTime + FADE_SECONDS);
    master.connect(context.destination);
    this.master = master;
    this.current = id;

    if (id === 'pad') this.buildPad(context, master);
    else if (id === 'rain') this.buildRain(context, master);
    else this.buildWaves(context, master);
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

  private buildPad(context: AudioContext, output: GainNode): void {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    const level = context.createGain();
    level.gain.value = 0.11;
    filter.connect(level).connect(output);
    this.sources.push(addLfo(context, filter.frequency, 0.05, 350));

    // Two slightly detuned voices per note give a soft chorus.
    const voices = PAD_CHORDS[0]!.flatMap((frequency) =>
      [-4, 4].map((detune) => {
        const oscillator = context.createOscillator();
        oscillator.type = 'triangle';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = detune;
        oscillator.connect(filter);
        oscillator.start();
        this.sources.push(oscillator);
        return oscillator;
      }),
    );

    let chord = 0;
    const id = window.setInterval(() => {
      chord = (chord + 1) % PAD_CHORDS.length;
      const glideEnd = context.currentTime + 5;
      voices.forEach((oscillator, index) => {
        const target = PAD_CHORDS[chord]![Math.floor(index / 2)]!;
        oscillator.frequency.setValueAtTime(oscillator.frequency.value, context.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(target, glideEnd);
      });
    }, CHORD_SECONDS * 1000);
    this.timers.push(id);
  }

  private buildRain(context: AudioContext, output: GainNode): void {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context, 'pink');
    source.loop = true;
    const highpass = context.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 450;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 5200;
    const level = context.createGain();
    level.gain.value = 0.55;
    source.connect(highpass).connect(lowpass).connect(level).connect(output);
    // Rain drifts slightly heavier and lighter.
    this.sources.push(addLfo(context, level.gain, 0.07, 0.12), addLfo(context, lowpass.frequency, 0.03, 900));
    source.start();
    this.sources.push(source);
  }

  private buildWaves(context: AudioContext, output: GainNode): void {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context, 'brown');
    source.loop = true;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 700;
    const swell = context.createGain();
    swell.gain.value = 0.45;
    source.connect(lowpass).connect(swell).connect(output);
    // One wave roughly every eight seconds: volume and brightness rise and fall together.
    this.sources.push(addLfo(context, swell.gain, 0.125, 0.35), addLfo(context, lowpass.frequency, 0.125, 450));
    source.start();
    this.sources.push(source);
  }
}
