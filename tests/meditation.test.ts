import { AmbientPlayer } from '@/lib/ambient';
import { clipSeconds } from '@/lib/narrator';
import { buildTimeline, captionAt, MEDITATIONS, pickForNow, speechSeconds, stepIndexAt } from '@/lib/meditation';
import { rankVoices } from '@/lib/voice';

describe('meditation timeline', () => {
  it.each(MEDITATIONS.flatMap((m) => m.lengths.map((minutes) => [m.id, minutes] as const)))(
    '%s fits %i minutes',
    (id, minutes) => {
      const meditation = MEDITATIONS.find((m) => m.id === id)!;
      const { total, steps } = buildTimeline(meditation, minutes, clipSeconds);
      // Within 15% of the chosen length, and never shorter than the script needs.
      expect(Math.abs(total - minutes * 60) / (minutes * 60)).toBeLessThan(0.15);
      for (let i = 1; i < steps.length; i += 1) {
        expect(steps[i]!.start).toBeCloseTo(steps[i - 1]!.start + steps[i - 1]!.duration, 5);
      }
    },
  );

  it('keeps spoken lines and stretches only the rests', () => {
    const scan = MEDITATIONS.find((m) => m.id === 'body-scan')!;
    const short = buildTimeline(scan, 5);
    const long = buildTimeline(scan, 15);
    const spoken = (t: typeof short) => t.steps.filter((s) => s.kind === 'say').map((s) => s.duration);
    expect(spoken(short)).toEqual(spoken(long));
    expect(long.total).toBeGreaterThan(short.total * 2.5);
  });

  it('finds the step and caption for a moment in time', () => {
    const timeline = buildTimeline(MEDITATIONS[0]!, 5);
    expect(stepIndexAt(timeline, 0)).toBe(0);
    expect(captionAt(timeline, 0)).toBeNull();
    const firstLine = timeline.steps[1]!;
    expect(captionAt(timeline, firstLine.start + 0.1)).toBe(firstLine.text);
    // The caption stays up through the pause after it.
    expect(captionAt(timeline, firstLine.start + firstLine.duration + 1)).toBe(firstLine.text);
    expect(stepIndexAt(timeline, timeline.total + 100)).toBe(timeline.steps.length - 1);
  });

  it('paces speech at about 130 words a minute', () => {
    expect(speechSeconds('one two three four five six seven eight nine ten')).toBeCloseTo(5.5, 0);
  });

  it('suggests something that suits the hour', () => {
    expect(pickForNow(7, 0).id).toBe('morning-light');
    expect(pickForNow(23, 3).id).toBe('drift-off');
    expect(pickForNow(18, 1).category).not.toBe('morning');
  });
});

describe('recorded narration', () => {
  it('has a voice clip for every line of every script', () => {
    // If this fails, a script line changed: run `npm run generate` in scripts/voice.
    const missing = MEDITATIONS.flatMap((m) =>
      m.steps.flatMap((s) => (s.kind === 'say' && clipSeconds(s.text) === undefined ? [`${m.id}: ${s.text}`] : [])),
    );
    expect(missing).toEqual([]);
  });

  it('times sessions with the real clip lengths', () => {
    const meditation = MEDITATIONS.find((m) => m.id === 'body-scan')!;
    const timeline = buildTimeline(meditation, 10, clipSeconds);
    const firstLine = timeline.steps.find((s) => s.kind === 'say')!;
    expect(firstLine.duration).toBeCloseTo(clipSeconds(firstLine.text!)! + 0.8, 5);
    expect(Math.abs(timeline.total - 600) / 600).toBeLessThan(0.15);
  });
});

describe('voice choice', () => {
  it('prefers natural English voices and drops novelty ones', () => {
    const ranked = rankVoices([
      { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
      { name: 'Bad News', lang: 'en-US', localService: true },
      { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US', localService: false },
      { name: 'Google français', lang: 'fr-FR', localService: false },
      { name: 'Google UK English Female', lang: 'en-GB', localService: false },
    ]);
    expect(ranked.map((v) => v.name)).toEqual([
      'Microsoft Aria Online (Natural) - English (United States)',
      'Google UK English Female',
      'Microsoft David - English (United States)',
    ]);
  });
});

describe('ambient player', () => {
  it('does not crash when disposed while the audio device is starting', async () => {
    let release!: () => void;
    class FakeContext {
      currentTime = 0;
      resume = () => new Promise<void>((resolve) => (release = resolve));
      close = () => Promise.resolve();
      createGain = vi.fn();
    }
    vi.stubGlobal('AudioContext', FakeContext);
    const player = new AmbientPlayer();
    const playing = player.play('pad');
    player.dispose();
    release();
    await expect(playing).resolves.toBeUndefined();
    expect(player.current).toBeNull();
    vi.unstubAllGlobals();
  });
});
