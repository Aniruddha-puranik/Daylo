'use client';

import { CloudRain, Music2, Pause, Play, RotateCcw, Volume2, Waves } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useBreathingSession } from '@/app/hooks/useBreathingSession';
import { AmbientPlayer, isAmbientSupported, SOUNDSCAPES, type SoundscapeId } from '@/lib/ambient';
import { playBreathCue, playFocusChime } from '@/lib/audio';
import { BREATHING_PATTERNS, ROUND_OPTIONS, sessionSeconds, type RoundsLabel } from '@/lib/breathing';
import { formatCountdown, toDateKey } from '@/lib/dates';
import { prefersReducedMotion } from '@/lib/motion';
import { STORAGE_KEYS, usePersistentState } from '@/lib/storage';
import { PageHeader } from '../../ui/PageHeader';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { useWorkspace } from '../WorkspaceProvider';

export type MindfulSession = { date: string; seconds: number; pattern: string };

const NO_SESSIONS: MindfulSession[] = [];
const SOUND_ICONS = { pad: Music2, rain: CloudRain, waves: Waves } satisfies Record<SoundscapeId, unknown>;
const ORB_SCALE = { inhale: 1, hold: 1, exhale: 0.62, rest: 0.62 } as const;
const STATUS_LABEL = { idle: 'Begin', running: 'Pause', paused: 'Resume', complete: 'Again' } as const;

export function MeditationView() {
  const { week } = useWorkspace();
  const [patternId, setPatternId] = useState(BREATHING_PATTERNS[0].id);
  const [roundsLabel, setRoundsLabel] = useState<RoundsLabel>('4');
  const rounds = Number(roundsLabel);
  const [cues, setCues] = usePersistentState(STORAGE_KEYS.breathCues, true);
  const [sessions, setSessions] = usePersistentState(STORAGE_KEYS.mindfulSessions, NO_SESSIONS);
  const pattern = BREATHING_PATTERNS.find((item) => item.id === patternId) ?? BREATHING_PATTERNS[0];

  const session = useBreathingSession(pattern, rounds, {
    onPhaseChange: (phaseIndex) => {
      if (cues) playBreathCue(pattern.phases[phaseIndex].action);
    },
    onComplete: () => {
      playFocusChime();
      setSessions((current) => [
        ...current,
        { date: toDateKey(new Date()), seconds: sessionSeconds(pattern, rounds), pattern: pattern.name },
      ]);
    },
  });

  const { status, moment } = session;
  const active = status === 'running' || status === 'paused';
  const totalSeconds = sessionSeconds(pattern, rounds);
  const remaining = Math.max(0, Math.ceil(totalSeconds - session.elapsed));

  const weekKeys = new Set(week.map((day) => day.key));
  const thisWeek = sessions.filter((item) => weekKeys.has(item.date));
  const mindfulMinutes = Math.round(thisWeek.reduce((sum, item) => sum + item.seconds, 0) / 60);

  // The orb eases to its next size over the length of the current phase.
  const reducedMotion = prefersReducedMotion();
  const orbStyle = {
    '--orb-scale': active ? ORB_SCALE[moment.phase.action] : 0.78,
    '--orb-ms': `${active && !reducedMotion ? moment.phase.seconds * 1000 : 600}ms`,
  } as CSSProperties;

  return (
    <>
      <PageHeader
        title="Meditation"
        subtitle="A few slow breaths to reset your mind, with calming sound if you like."
      />

      <div className="grid meditation-grid">
        <section className="card breathe-card" aria-labelledby="breathe-title">
          <div className="breathe-head">
            <h2 className="cardtitle" id="breathe-title">
              Guided breathing
            </h2>
            <div className="pattern-picker" role="radiogroup" aria-label="Breathing exercise">
              {BREATHING_PATTERNS.map((item) => (
                <button
                  type="button"
                  role="radio"
                  key={item.id}
                  aria-checked={item.id === pattern.id}
                  className="pattern-option"
                  disabled={active}
                  onClick={() => setPatternId(item.id)}
                >
                  <strong>{item.name}</strong>
                  <span>{item.summary}</span>
                </button>
              ))}
            </div>
            <p className="breathe-benefit">{pattern.benefit}</p>
          </div>

          <div className={`breath-stage ${active ? 'is-active' : ''}`}>
            <div className={`breath-orb phase-${active ? moment.phase.action : 'idle'}`} style={orbStyle}>
              <div className="breath-orb-core">
                <span className="breath-cue" aria-live="polite">
                  {status === 'complete' ? 'Well done' : active ? moment.phase.cue : 'Ready when you are'}
                </span>
                {active && <span className="breath-count">{moment.secondsLeft}</span>}
              </div>
            </div>
          </div>

          <div className="breath-progress" aria-hidden={!active}>
            {active
              ? `Round ${moment.round + 1} of ${rounds} · ${formatCountdown(remaining)} left`
              : status === 'complete'
                ? `${rounds} rounds complete. Notice how you feel.`
                : `${rounds} rounds · about ${Math.round(totalSeconds / 60) || 1} min`}
          </div>

          <div className="breath-controls">
            <SegmentedControl
              label="Rounds"
              options={ROUND_OPTIONS}
              value={roundsLabel}
              onChange={setRoundsLabel}
              renderLabel={(value) => `${value} rounds`}
            />
            <div className="button-group">
              <button
                type="button"
                className="button lime"
                onClick={status === 'running' ? session.pause : session.start}
              >
                {status === 'running' ? <Pause size={15} /> : <Play size={15} />}
                {STATUS_LABEL[status]}
              </button>
              {status !== 'idle' && (
                <button type="button" className="button outline" onClick={session.reset}>
                  <RotateCcw size={14} /> Reset
                </button>
              )}
            </div>
          </div>

          <label className="cue-toggle">
            <input
              type="checkbox"
              className="switch"
              checked={cues}
              onChange={(event) => setCues(event.target.checked)}
            />
            Soft sound cues, so you can close your eyes
          </label>
        </section>

        <div className="meditation-side">
          <Soundscapes />

          <section className="card">
            <div className="card-head">
              <div>
                <h2 className="cardtitle">This week</h2>
                <p className="cardhint">Small pauses add up.</p>
              </div>
            </div>
            <dl className="summary-list">
              <div className="summary-row">
                <dt>Breathing sessions</dt>
                <dd>{thisWeek.length}</dd>
              </div>
              <div className="summary-row">
                <dt>Mindful minutes</dt>
                <dd>{mindfulMinutes}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}

function Soundscapes() {
  const player = useRef<AmbientPlayer | null>(null);
  const [playing, setPlaying] = useState<SoundscapeId | null>(null);
  const [volume, setVolume] = usePersistentState(STORAGE_KEYS.ambientVolume, 0.5);
  const supported = isAmbientSupported();

  // Stop the music when leaving the page.
  useEffect(() => () => player.current?.dispose(), []);

  function toggle(id: SoundscapeId) {
    player.current ??= new AmbientPlayer();
    player.current.setVolume(volume);
    if (playing === id) {
      player.current.stop();
      setPlaying(null);
    } else {
      void player.current.play(id);
      setPlaying(id);
    }
  }

  function changeVolume(next: number) {
    setVolume(next);
    player.current?.setVolume(next);
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="cardtitle">Relaxing sounds</h2>
          <p className="cardhint">Generated live on your device, and it loops forever.</p>
        </div>
      </div>

      {supported ? (
        <>
          <div className="soundscape-list">
            {SOUNDSCAPES.map(({ id, name, description }) => {
              const Icon = SOUND_ICONS[id];
              const isPlaying = playing === id;
              return (
                <button
                  type="button"
                  key={id}
                  className={`soundscape ${isPlaying ? 'is-playing' : ''}`}
                  aria-pressed={isPlaying}
                  onClick={() => toggle(id)}
                >
                  <span className="soundscape-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className="soundscape-copy">
                    <strong>{name}</strong>
                    <span>{isPlaying ? 'Playing' : description}</span>
                  </span>
                  {isPlaying ? (
                    <span className="eq" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : (
                    <Play size={15} aria-hidden="true" className="soundscape-play" />
                  )}
                </button>
              );
            })}
          </div>
          <label className="volume-control">
            <Volume2 size={16} aria-hidden="true" />
            <span className="visually-hidden">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => changeVolume(Number(event.target.value))}
            />
          </label>
        </>
      ) : (
        <p className="inline-empty">This browser can’t play generated audio.</p>
      )}
    </section>
  );
}
