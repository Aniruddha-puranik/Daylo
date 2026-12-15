/**
 * The device's speech voice (Web Speech API). Meditations use recorded narration (see narrator.ts); this is only the
 * fallback for a line without a clip, and it picks the most natural English voice available.
 */

const STORAGE_KEY = 'daylo-voice';

export type VoicePrefs = { enabled: boolean; voiceName: string | null };

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function readVoicePrefs(): VoicePrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<VoicePrefs> | null;
    return { enabled: raw?.enabled ?? true, voiceName: typeof raw?.voiceName === 'string' ? raw.voiceName : null };
  } catch {
    return { enabled: true, voiceName: null };
  }
}

export function saveVoicePrefs(prefs: VoicePrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Private mode or full storage: the choice just won't be remembered.
  }
}

/** Higher is better: natural/neural voices first, then good cloud voices, English before everything else. */
export function voiceScore(voice: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>): number {
  const name = voice.name.toLowerCase();
  let score = 0;
  if (voice.lang.toLowerCase().startsWith('en')) score += 100;
  if (/natural|neural|premium|enhanced/.test(name)) score += 50;
  if (/google/.test(name)) score += 25;
  if (/(aria|jenny|sonia|libby|ava|emma|andrew|brian|samantha|serena|daniel|karen|moira)/.test(name)) score += 10;
  if (/en-(gb|au|ie)/i.test(voice.lang)) score += 3;
  if (/(compact|espeak|zarvox|bad news|bells|whisper|trinoids|albert|jester|cellos|organ)/.test(name)) score -= 80;
  return score;
}

export function rankVoices<T extends Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>>(voices: T[]): T[] {
  return voices.filter((voice) => voiceScore(voice) >= 100).sort((a, b) => voiceScore(b) - voiceScore(a));
}

/** Resolves with the available voices; some browsers only fill the list after a `voiceschanged` event. */
export function loadVoices(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener('voiceschanged', done);
      resolve(synth.getVoices());
    };
    synth.addEventListener('voiceschanged', done);
    window.setTimeout(done, timeoutMs);
  });
}

/**
 * Speaks one line. The promise settles when the line ends, is cancelled, or fails, never rejecting:
 * a meditation should carry on silently rather than stop if the speech engine has a problem.
 */
export function speak(text: string, voice: SpeechSynthesisVoice | null): Promise<void> {
  if (!isSpeechSupported()) return Promise.resolve();
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    voice ??= rankVoices(window.speechSynthesis.getVoices())[0] ?? null;
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    // Slower and slightly lower than normal speech: unhurried, like a guide in the room.
    utterance.rate = 0.86;
    utterance.pitch = 0.96;
    utterance.volume = 1;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(watchdog);
      resolve();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    // Some engines never fire `end`; don't let the session wait forever.
    const words = text.split(/\s+/).length;
    const watchdog = window.setTimeout(finish, (words / 1.6 + 6) * 1000);
    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking(): void {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}
