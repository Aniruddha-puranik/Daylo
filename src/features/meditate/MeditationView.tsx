'use client';

import {
  ArrowLeft,
  CloudRain,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MeditationArt, PALETTES } from '@/components/art/MeditationArt';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { Switch } from '@/components/ui/Switch';
import { AmbientPlayer, SOUNDSCAPES, type SoundscapeId } from '@/lib/ambient';
import { formatClock } from '@/lib/timer';
import { logSession } from '@/lib/db/wellbeing';
import {
  buildTimeline,
  captionAt,
  findMeditation,
  stepIndexAt,
  type Meditation,
  type Timeline,
} from '@/lib/meditation';
import { playBell } from '@/lib/sound';
import {
  isSpeechSupported,
  loadVoices,
  rankVoices,
  readVoicePrefs,
  saveVoicePrefs,
  speak,
  stopSpeaking,
  type VoicePrefs,
} from '@/lib/voice';
import styles from './MeditationView.module.css';

const SOUND_ICONS = { pad: Music, rain: CloudRain, waves: Waves } as const;
const AMBIENT_VOLUME = 0.45;
const DUCKED_VOLUME = 0.18;

type Setup = { minutes: number; soundscape: SoundscapeId | null; voice: SpeechSynthesisVoice | null; voiceOn: boolean };

/** Voices on this device, best first, plus the saved preference. Loads after mount. */
function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [prefs, setPrefs] = useState<VoicePrefs>({ enabled: true, voiceName: null });
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    let alive = true;
    void loadVoices().then((all) => {
      if (!alive) return;
      setSupported(isSpeechSupported());
      setVoices(rankVoices(all));
      setPrefs(readVoicePrefs());
    });
    return () => {
      alive = false;
    };
  }, []);
  const update = (next: VoicePrefs) => {
    setPrefs(next);
    saveVoicePrefs(next);
  };
  const voice = voices.find((item) => item.name === prefs.voiceName) ?? voices[0] ?? null;
  return { voices, voice, prefs, update, supported: supported && voices.length > 0 };
}

export function MeditationView({ id }: { id: string }) {
  const meditation = findMeditation(id);
  const [setup, setSetup] = useState<Setup | null>(null);

  if (!meditation) {
    return (
      <EmptyState
        title="Meditation not found"
        action={
          <Link href="/meditate" className="btn">
            Back to meditations
          </Link>
        }
      >
        It may have been renamed.
      </EmptyState>
    );
  }
  if (setup) return <Player meditation={meditation} setup={setup} onExit={() => setSetup(null)} />;
  return <Details meditation={meditation} onBegin={setSetup} />;
}

function Details({ meditation, onBegin }: { meditation: Meditation; onBegin: (setup: Setup) => void }) {
  const [minutes, setMinutes] = useState(meditation.lengths[Math.min(1, meditation.lengths.length - 1)]!);
  const [soundscape, setSoundscape] = useState<SoundscapeId | null>(meditation.category === 'sleep' ? 'rain' : 'pad');
  const { voices, voice, prefs, update, supported } = useVoices();
  const [previewing, setPreviewing] = useState(false);
  const voiceOn = supported && prefs.enabled;

  const preview = async () => {
    setPreviewing(true);
    stopSpeaking();
    await speak('Take a deep breath in. And let it go.', voice);
    setPreviewing(false);
  };
  useEffect(() => stopSpeaking, []);

  return (
    <div className={styles.details}>
      <Link href="/meditate" className={`btn btn-ghost btn-sm ${styles.back}`}>
        <ArrowLeft aria-hidden="true" /> Meditations
      </Link>

      <div className={`${styles.hero} rise`}>
        <MeditationArt motif={meditation.motif} palette={meditation.palette} className={styles.heroArt} />
        <div className={styles.heroText}>
          <span className="eyebrow">{meditation.technique}</span>
          <h1 className={`display ${styles.title}`}>{meditation.title}</h1>
          <p className={styles.blurb}>{meditation.blurb}</p>
        </div>
      </div>

      <div className={`card ${styles.options} rise`}>
        <div className="field">
          <span>Length</span>
          <Segmented
            label="Length"
            value={String(minutes)}
            onChange={(value) => setMinutes(Number(value))}
            options={meditation.lengths.map((value) => ({ value: String(value), label: `${value} min` }))}
          />
        </div>

        <div className="field">
          <span>Background sound</span>
          <div className={styles.chips}>
            <button
              type="button"
              className={`chip ${styles.chip}`}
              aria-pressed={soundscape === null}
              onClick={() => setSoundscape(null)}
            >
              <VolumeX aria-hidden="true" /> Silence
            </button>
            {SOUNDSCAPES.map((item) => {
              const Icon = SOUND_ICONS[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`chip ${styles.chip}`}
                  aria-pressed={soundscape === item.id}
                  onClick={() => setSoundscape(item.id)}
                  title={item.description}
                >
                  <Icon aria-hidden="true" /> {item.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.voiceRow}>
          <div className={styles.voiceLabel}>
            <strong>Voice guide</strong>
            <span className="hint">
              {supported
                ? 'Spoken instructions, read by a voice on your device.'
                : 'Your browser has no speech voices, so instructions appear as captions.'}
            </span>
          </div>
          <Switch
            label="Voice guide"
            checked={voiceOn}
            onChange={(enabled) => supported && update({ ...prefs, enabled })}
          />
        </div>

        {voiceOn && voices.length > 1 && (
          <div className={styles.voicePick}>
            <label className="field">
              <span>Voice</span>
              <select
                className="select"
                value={voice?.name ?? ''}
                onChange={(event) => update({ ...prefs, voiceName: event.target.value })}
              >
                {voices.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name.replace(/^Microsoft /, '').replace(/ - English.*$/, '')} ({item.lang})
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn" onClick={() => void preview()} disabled={previewing}>
              <Volume2 aria-hidden="true" /> {previewing ? 'Playing…' : 'Preview'}
            </button>
          </div>
        )}

        <button
          type="button"
          className={`btn btn-primary btn-lg ${styles.begin}`}
          onClick={() => {
            stopSpeaking();
            onBegin({ minutes, soundscape, voice, voiceOn });
          }}
        >
          <Play aria-hidden="true" /> Begin · {minutes} min
        </button>
      </div>
    </div>
  );
}

/**
 * Plays a meditation on a clock. Silences come from the timeline; a spoken line may run longer than its slot, in which
 * case the clock waits for the voice so lines never overlap. Pausing stops the clock and the voice; resuming repeats
 * the interrupted line.
 */
function useMeditationClock(timeline: Timeline, setup: Setup, ambient: React.RefObject<AmbientPlayer | null>) {
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [voiceOn, setVoiceOn] = useState(setup.voiceOn);
  const state = useRef({
    elapsed: 0,
    last: 0,
    step: -1,
    speaking: 0,
    interrupted: false,
    paused: false,
    voiceOn: setup.voiceOn,
  });

  const sayLine = useCallback(
    (text: string) => {
      const s = state.current;
      if (!s.voiceOn) return;
      const token = ++s.speaking;
      ambient.current?.setVolume(DUCKED_VOLUME);
      void speak(text, setup.voice).then(() => {
        if (s.speaking !== token) return;
        s.speaking = 0;
        if (!s.paused) ambient.current?.setVolume(AMBIENT_VOLUME);
      });
    },
    [ambient, setup.voice],
  );

  useEffect(() => {
    const s = state.current;
    s.last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - s.last) / 1000;
      s.last = now;
      if (s.paused || s.elapsed >= timeline.total) return;

      let next = s.elapsed + dt;
      const current = timeline.steps[s.step];
      // Hold the clock at the end of a line while the voice is still reading it.
      if (current?.kind === 'say' && s.speaking && next >= current.start + current.duration) {
        next = current.start + current.duration - 0.001;
      }
      s.elapsed = Math.min(next, timeline.total);

      const index = stepIndexAt(timeline, s.elapsed);
      if (index !== s.step) {
        s.step = index;
        const step = timeline.steps[index]!;
        if (step.kind === 'say' && step.text) sayLine(step.text);
        if (step.kind === 'bell') playBell();
      }
      setElapsed(s.elapsed);
    }, 150);
    return () => {
      window.clearInterval(id);
      s.speaking = 0;
      stopSpeaking();
    };
  }, [timeline, sayLine]);

  const togglePause = useCallback(() => {
    const s = state.current;
    s.paused = !s.paused;
    s.last = performance.now();
    if (s.paused) {
      s.interrupted = s.speaking !== 0;
      s.speaking = 0;
      stopSpeaking();
      ambient.current?.setVolume(0);
    } else {
      ambient.current?.setVolume(AMBIENT_VOLUME);
      const step = timeline.steps[s.step];
      if (s.interrupted && step?.kind === 'say' && step.text) sayLine(step.text);
      s.interrupted = false;
    }
    setPaused(s.paused);
  }, [ambient, sayLine, timeline]);

  const toggleVoice = useCallback(() => {
    const s = state.current;
    s.voiceOn = !s.voiceOn;
    if (!s.voiceOn) {
      s.speaking = 0;
      stopSpeaking();
      ambient.current?.setVolume(AMBIENT_VOLUME);
    }
    setVoiceOn(s.voiceOn);
  }, [ambient]);

  return { elapsed, paused, voiceOn, togglePause, toggleVoice, done: elapsed >= timeline.total };
}

function Player({ meditation, setup, onExit }: { meditation: Meditation; setup: Setup; onExit: () => void }) {
  const router = useRouter();
  const timeline = useMemo(() => buildTimeline(meditation, setup.minutes), [meditation, setup.minutes]);
  const ambient = useRef<AmbientPlayer | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [startedAt] = useState(() => Date.now());
  const logged = useRef(false);
  const clock = useMeditationClock(timeline, setup, ambient);
  const caption = captionAt(timeline, clock.elapsed);
  const colors = PALETTES[meditation.palette];

  useEffect(() => {
    if (!setup.soundscape) return;
    const player = new AmbientPlayer();
    ambient.current = player;
    player.setVolume(AMBIENT_VOLUME);
    void player.play(setup.soundscape);
    return () => {
      ambient.current = null;
      player.dispose();
    };
  }, [setup.soundscape]);

  const record = useCallback(() => {
    if (logged.current) return;
    logged.current = true;
    const minutes = clock.elapsed / 60;
    if (minutes >= 1) void logSession({ kind: 'meditate', minutes, label: meditation.title, startedAt });
  }, [clock.elapsed, meditation.title, startedAt]);

  useEffect(() => {
    if (!clock.done) return;
    record();
    ambient.current?.stop();
  }, [clock.done, record]);

  // Space pauses and resumes.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === ' ' && !clock.done) {
        event.preventDefault();
        clock.togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clock]);

  const end = () => {
    record();
    onExit();
  };

  return (
    <div
      className={styles.player}
      data-dark={meditation.palette === 'night' || undefined}
      style={
        {
          '--from': colors.from,
          '--to': colors.to,
          '--ink': colors.ink,
          '--glow': colors.glow,
        } as React.CSSProperties
      }
      role="dialog"
      aria-modal="true"
      aria-label={`${meditation.title} meditation`}
    >
      <div className={styles.topBar}>
        <span className={styles.playerTitle}>{meditation.title}</span>
        <div className={styles.topActions}>
          {setup.voiceOn && (
            <button
              type="button"
              className={styles.iconButton}
              onClick={clock.toggleVoice}
              aria-label={clock.voiceOn ? 'Turn voice off' : 'Turn voice on'}
              title={clock.voiceOn ? 'Voice on' : 'Voice off'}
            >
              {clock.voiceOn ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
            </button>
          )}
          {setup.soundscape && (
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => {
                ambient.current?.setVolume(soundOn ? 0 : AMBIENT_VOLUME);
                setSoundOn(!soundOn);
              }}
              aria-label={soundOn ? 'Mute background sound' : 'Unmute background sound'}
            >
              {soundOn ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            </button>
          )}
          <button type="button" className={styles.iconButton} onClick={end} aria-label="End meditation">
            <X aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={styles.stage}>
        <div className={styles.orb} data-paused={clock.paused || clock.done || undefined} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div className={styles.captionBox} aria-live="polite">
          <AnimatePresence initial={false}>
            {clock.done ? (
              <motion.div
                key="done"
                className={styles.finished}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.5 }}
              >
                <p className={`display ${styles.doneTitle}`}>{meditation.quietEnding ? 'Sleep well.' : 'Well done.'}</p>
                <p className={styles.caption}>
                  {setup.minutes} minutes of {meditation.technique.toLowerCase()}. Notice how you feel.
                </p>
                <div className={styles.doneActions}>
                  <button type="button" className={styles.pill} onClick={() => router.push('/meditate')}>
                    Done
                  </button>
                  <button type="button" className={styles.ghostPill} onClick={onExit}>
                    <RotateCcw aria-hidden="true" /> Again
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.p
                key={caption ?? 'silence'}
                className={styles.caption}
                initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                animate={{ opacity: caption ? 1 : 0, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }}
                transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {caption ?? ' '}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      {!clock.done && (
        <div className={styles.controls}>
          <div className={styles.progressRow}>
            <span className="tabular">{formatClock(clock.elapsed * 1000)}</span>
            <div className={styles.track} aria-hidden="true">
              <span style={{ width: `${(clock.elapsed / timeline.total) * 100}%` }} />
            </div>
            <span className="tabular">-{formatClock(Math.max(0, timeline.total - clock.elapsed) * 1000)}</span>
          </div>
          <button
            type="button"
            className={styles.playButton}
            onClick={clock.togglePause}
            aria-label={clock.paused ? 'Resume' : 'Pause'}
          >
            {clock.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
        </div>
      )}
    </div>
  );
}
