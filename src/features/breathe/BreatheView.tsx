'use client';

import {
  BellRing,
  CloudRain,
  Droplets,
  Flame,
  MoonStar,
  Music,
  Trees,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Segmented } from '@/components/ui/Segmented';
import { useToast } from '@/components/ui/Toast';
import { AmbientPlayer, preloadSoundscape, SOUNDSCAPES, type SoundscapeId } from '@/lib/ambient';
import { BREATHING_PATTERNS, momentAt, roundsFor, SESSION_MINUTES, type BreathingPattern } from '@/lib/breathing';
import { useSessions, useSettings, useToday } from '@/lib/db/hooks';
import { logSession } from '@/lib/db/wellbeing';
import { playBreathCue } from '@/lib/sound';
import styles from './BreatheView.module.css';

const SOUND_ICONS = {
  pad: Music,
  rain: CloudRain,
  waves: Waves,
  forest: Trees,
  stream: Droplets,
  fire: Flame,
  night: MoonStar,
  bowls: BellRing,
} as const;

type Session = { pattern: BreathingPattern; rounds: number; startedAt: number };

export function BreatheView() {
  const [patternId, setPatternId] = useState<BreathingPattern['id']>('coherent');
  const [minutes, setMinutes] = useState<(typeof SESSION_MINUTES)[number]>(3);
  const [soundscape, setSoundscape] = useState<SoundscapeId | null>('pad');
  const [session, setSession] = useState<Session | null>(null);
  const today = useToday();
  const sessions = useSessions(today);
  const pattern = BREATHING_PATTERNS.find((item) => item.id === patternId)!;
  const breathedToday = (sessions ?? []).filter((item) => item.kind === 'breathe' && item.deletedAt === null).length;

  if (session) {
    return <Breathing session={session} soundscape={soundscape} onEnd={() => setSession(null)} />;
  }

  return (
    <>
      <PageHeader eyebrow="Wellbeing" title="Breathe">
        A few slow minutes to settle your body and mind.
        {breathedToday > 0 && ` ${breathedToday} ${breathedToday === 1 ? 'session' : 'sessions'} today.`}
      </PageHeader>

      <div className={styles.setup}>
        <div className={styles.patterns} role="radiogroup" aria-label="Breathing pattern">
          {BREATHING_PATTERNS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={item.id === patternId}
              className={`card ${styles.pattern}`}
              onClick={() => setPatternId(item.id)}
            >
              <span className={styles.rhythm}>{item.rhythm}</span>
              <span className={styles.patternName}>{item.name}</span>
              <span className="hint">{item.benefit}</span>
            </button>
          ))}
        </div>

        <div className={styles.options}>
          <div className="field">
            <span>Length</span>
            <Segmented
              label="Session length"
              value={String(minutes)}
              onChange={(value) => setMinutes(Number(value) as typeof minutes)}
              options={SESSION_MINUTES.map((value) => ({ value: String(value), label: `${value} min` }))}
            />
          </div>
          {
            <div className="field">
              <span>Background sound</span>
              <div className={styles.sounds}>
                <button
                  type="button"
                  className={`chip ${styles.sound}`}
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
                      className={`chip ${styles.sound}`}
                      aria-pressed={soundscape === item.id}
                      onClick={() => {
                        setSoundscape(item.id);
                        void preloadSoundscape(item.id);
                      }}
                      title={item.description}
                    >
                      <Icon aria-hidden="true" /> {item.name}
                    </button>
                  );
                })}
              </div>
            </div>
          }
        </div>

        <button
          type="button"
          className={`btn btn-primary btn-lg ${styles.begin}`}
          onClick={() => setSession({ pattern, rounds: roundsFor(pattern, minutes), startedAt: Date.now() })}
        >
          <Wind aria-hidden="true" /> Begin
        </button>
      </div>
    </>
  );
}

function Breathing({
  session,
  soundscape,
  onEnd,
}: {
  session: Session;
  soundscape: SoundscapeId | null;
  onEnd: () => void;
}) {
  const { sounds } = useSettings();
  const toast = useToast();
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const player = useRef<AmbientPlayer | null>(null);
  const finished = useRef(false);
  const lastPhase = useRef(-1);
  const { pattern, rounds } = session;
  const moment = useMemo(() => momentAt(pattern, rounds, elapsed), [pattern, rounds, elapsed]);

  useEffect(() => {
    const id = window.setInterval(() => setElapsed((Date.now() - session.startedAt) / 1000), 100);
    return () => window.clearInterval(id);
  }, [session.startedAt]);

  useEffect(() => {
    if (!soundscape) return;
    const ambient = new AmbientPlayer();
    player.current = ambient;
    void ambient.play(soundscape);
    return () => ambient.dispose();
  }, [soundscape]);

  useEffect(() => {
    player.current?.setVolume(muted ? 0 : 0.5);
  }, [muted]);

  const stop = useCallback(
    (completed: boolean) => {
      if (finished.current) return;
      finished.current = true;
      const minutes = (Date.now() - session.startedAt) / 60_000;
      player.current?.stop();
      if (minutes >= 0.5)
        void logSession({ kind: 'breathe', minutes, label: pattern.name, startedAt: session.startedAt });
      if (completed) toast.show('Nicely done. Take that calm with you.');
      onEnd();
    },
    [session.startedAt, pattern.name, toast, onEnd],
  );

  useEffect(() => {
    if (moment.done) stop(true);
  }, [moment.done, stop]);

  // A soft cue at the start of every phase.
  const phaseKey = moment.round * 10 + moment.phaseIndex;
  useEffect(() => {
    if (phaseKey === lastPhase.current || moment.done) return;
    lastPhase.current = phaseKey;
    if (sounds && !muted && moment.phase.action !== 'hold' && moment.phase.action !== 'rest') {
      playBreathCue(moment.phase.action === 'inhale');
    }
  }, [phaseKey, moment, sounds, muted]);

  const expanded = moment.phase.action === 'inhale' || moment.phase.action === 'hold';

  return (
    <div className={styles.session}>
      <div className={styles.sessionBar}>
        <span className="muted">
          {pattern.name} · round {Math.min(moment.round + 1, rounds)} of {rounds}
        </span>
        <div className={styles.sessionActions}>
          {soundscape && (
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setMuted((value) => !value)}
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => stop(false)}>
            <X aria-hidden="true" /> End
          </button>
        </div>
      </div>

      <div className={styles.stage}>
        <div
          className={styles.orb}
          data-expanded={expanded}
          style={{ '--phase': `${moment.phase.seconds}s` } as React.CSSProperties}
          aria-hidden="true"
        />
        <div className={styles.cue} aria-live="polite">
          <span className={`display ${styles.cueText}`}>{moment.phase.cue}</span>
          <span className={`tabular ${styles.count}`}>{moment.secondsLeft}</span>
        </div>
      </div>

      <div className={styles.progress} aria-hidden="true">
        <span
          style={{
            width: `${Math.min(100, (elapsed / (rounds * pattern.phases.reduce((s, p) => s + p.seconds, 0))) * 100)}%`,
          }}
        />
      </div>
    </div>
  );
}
