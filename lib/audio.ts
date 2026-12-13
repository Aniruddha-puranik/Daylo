type WindowWithWebkitAudio = Window & { webkitAudioContext?: typeof AudioContext };

type ToneOptions = { volume?: number; gap?: number; length?: number };

/** Plays a few soft sine notes in sequence. Silently does nothing where Web Audio is unavailable. */
function playTones(frequencies: number[], { volume = 0.18, gap = 0.14, length = 1.25 }: ToneOptions = {}): void {
  if (typeof window === 'undefined') return;
  const AudioContextClass = window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;
  if (!AudioContextClass) return;

  try {
    const context = new AudioContextClass();
    const now = context.currentTime;

    frequencies.forEach((frequency, index) => {
      const startAt = now + index * gap;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, startAt);
      // A short attack avoids an audible click.
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + length);
    });

    // Release the audio device once the notes have finished.
    const totalSeconds = (frequencies.length - 1) * gap + length;
    window.setTimeout(() => void context.close().catch(() => undefined), totalSeconds * 1000 + 100);
  } catch {
    // Autoplay policies or missing audio hardware: sounds are a nicety, never an error.
  }
}

/** Two-note chime (A5 and C♯6, a soft major third) for the end of a focus or breathing session. */
export function playFocusChime(): void {
  playTones([880, 1108.73]);
}

const BREATH_CUE_FREQUENCY = { inhale: 528, hold: 440, exhale: 396, rest: 440 } as const;

/** A quiet, short tone marking each breathing phase, so the exercise can be followed with eyes closed. */
export function playBreathCue(action: keyof typeof BREATH_CUE_FREQUENCY): void {
  playTones([BREATH_CUE_FREQUENCY[action]], { volume: 0.07, length: 0.9 });
}
