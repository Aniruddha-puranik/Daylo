/**
 * Guided meditations: a small library of original scripts, and the timing that fits a script to the length the
 * listener picks. Spoken lines and short pauses keep their length; the open "rest" silences stretch or shrink.
 */

export type Step =
  | { kind: 'say'; text: string }
  | { kind: 'pause'; seconds: number }
  | { kind: 'rest'; weight: number }
  | { kind: 'bell' };

export type MeditationCategory = 'start' | 'stress' | 'focus' | 'sleep' | 'kindness' | 'morning';

export type Motif = 'enso' | 'waves' | 'cloud' | 'drops' | 'moon' | 'sun' | 'spark' | 'heart' | 'leaf' | 'peaks';

export type Palette = 'sage' | 'sky' | 'dusk' | 'plum' | 'night' | 'amber' | 'slate' | 'rose';

export type Meditation = {
  id: string;
  title: string;
  blurb: string;
  technique: string;
  category: MeditationCategory;
  lengths: number[];
  motif: Motif;
  palette: Palette;
  /** Sleep sessions end quietly: no closing bell, and the sound fades away. */
  quietEnding?: boolean;
  steps: Step[];
};

export const CATEGORIES: { id: MeditationCategory; label: string }[] = [
  { id: 'start', label: 'Start here' },
  { id: 'stress', label: 'Stress' },
  { id: 'focus', label: 'Focus' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'kindness', label: 'Kindness' },
  { id: 'morning', label: 'Morning' },
];

const say = (text: string): Step => ({ kind: 'say', text });
const pause = (seconds: number): Step => ({ kind: 'pause', seconds });
const rest = (weight = 1): Step => ({ kind: 'rest', weight });
const bell: Step = { kind: 'bell' };

export const MEDITATIONS: Meditation[] = [
  {
    id: 'first-steps',
    title: 'First steps',
    blurb: 'Learn the basics: settle the body, follow the breath, and come back when the mind wanders.',
    technique: 'Breath counting',
    category: 'start',
    lengths: [5, 10, 15],
    motif: 'enso',
    palette: 'sage',
    steps: [
      bell,
      say('Welcome. Find a comfortable way to sit, with your back upright but not stiff.'),
      pause(3),
      say('Let your hands rest wherever they feel comfortable.'),
      pause(2),
      say("When you're ready, gently close your eyes, or let your gaze soften toward the floor."),
      pause(4),
      say('Take a deep breath in through your nose.'),
      pause(3),
      say('And slowly let it go.'),
      pause(3),
      say('Once more. Breathe in deeply.'),
      pause(3),
      say('And let it all out.'),
      pause(4),
      say("Now let your breathing find its own natural rhythm. There's nothing to change."),
      pause(5),
      say('Notice the feeling of your body being supported, by the chair, the floor, or the bed.'),
      pause(6),
      say('Bring your attention to the breath. Notice where you feel it most. The nose, the chest, or the belly.'),
      pause(6),
      say(
        'Silently count each breath. One as you breathe in. Two as you breathe out. Up to ten, then start again at one.',
      ),
      rest(3),
      say("If you notice your mind has wandered, that's completely normal. Simply come back, and start again at one."),
      rest(3),
      say('Wherever your mind is now, gently return to the breath.'),
      rest(2),
      say('Now let go of counting. Let the mind be completely free for a few moments.'),
      pause(12),
      say('Bring your attention back to the feeling of your body, and the sounds around you.'),
      pause(5),
      say("When you're ready, gently open your eyes."),
      pause(3),
      say('Take a moment to notice how you feel. Well done.'),
      pause(2),
      bell,
    ],
  },
  {
    id: 'body-scan',
    title: 'Body scan',
    blurb: 'Move slowly from head to toe, noticing and softening as you go.',
    technique: 'Body scan',
    category: 'start',
    lengths: [5, 10, 15],
    motif: 'waves',
    palette: 'sky',
    steps: [
      bell,
      say('Make yourself comfortable, sitting or lying down.'),
      pause(3),
      say('Close your eyes, and take a slow, deep breath in.'),
      pause(3),
      say('And a long breath out.'),
      pause(4),
      say('Again. Breathe in.'),
      pause(3),
      say('And let it go, feeling your body grow a little heavier.'),
      pause(5),
      say("We'll move our attention slowly through the body, simply noticing. There's nothing to fix."),
      pause(4),
      say('Start at the top of your head. Notice any sensation there. Warmth, tingling, or nothing at all.'),
      rest(),
      say('Let your attention move to your forehead. Let it soften. Relax the space between your eyebrows.'),
      rest(),
      say('Relax your jaw. Let your teeth part slightly, and your tongue rest.'),
      rest(),
      say('Now your neck and shoulders. If they are holding on, let them drop a little.'),
      rest(1.5),
      say('Move down through your arms, to your hands. Notice your fingers, resting.'),
      rest(),
      say('Bring your attention to your chest, rising and falling with each breath.'),
      rest(),
      say('Now the belly. Let it be soft. Let the breath move it freely.'),
      rest(),
      say('Notice your lower back, and the places where your body meets the surface beneath you.'),
      rest(),
      say('Move down through your hips and into your legs. Feel their weight.'),
      rest(),
      say('Your knees. Your calves. All the way down to your feet.'),
      rest(),
      say('Notice the soles of your feet, and each of your toes.'),
      rest(),
      say('Now sense the whole body at once, from head to toe, breathing.'),
      rest(2),
      say('Rest here, letting the body be exactly as it is.'),
      rest(2),
      say('Slowly bring some movement back. Wiggle your fingers and toes.'),
      pause(4),
      say("When you're ready, open your eyes."),
      pause(3),
      say('Carry this ease with you.'),
      pause(2),
      bell,
    ],
  },
  {
    id: 'reset',
    title: 'Three-minute reset',
    blurb: 'A short pause for a busy day: notice, breathe, and widen back out.',
    technique: 'Breathing space',
    category: 'stress',
    lengths: [3, 5],
    motif: 'cloud',
    palette: 'rose',
    steps: [
      bell,
      say("Pause whatever you're doing. Sit up a little, and close your eyes if that feels right."),
      pause(4),
      say('First, simply notice what is here. What thoughts are passing through? What are you feeling?'),
      rest(),
      say('No need to change anything. Just acknowledge it, the way you would notice the weather.'),
      rest(),
      say('Now gather your attention onto the breath. Feel each breath in, and each breath out.'),
      rest(1.5),
      say("If the mind pulls away, that's fine. Kindly bring it back to the next breath."),
      rest(),
      say('Now let your awareness widen to include your whole body. Your posture. Your face. Your hands.'),
      rest(),
      say('Breathe as if your whole body is breathing.'),
      rest(),
      say("In a moment, you'll return to your day. Take one more deep breath in."),
      pause(3),
      say('And out.'),
      pause(3),
      say('Open your eyes, and carry on, a little steadier.'),
      pause(2),
      bell,
    ],
  },
  {
    id: 'let-it-settle',
    title: 'Let it settle',
    blurb: 'For a busy or anxious mind. Name what comes up, and let the mind clear on its own.',
    technique: 'Noting',
    category: 'stress',
    lengths: [5, 10, 15],
    motif: 'drops',
    palette: 'plum',
    steps: [
      bell,
      say('Find a steady posture, and close your eyes.'),
      pause(3),
      say('Take three slow breaths. In through the nose, and out through the mouth.'),
      pause(14),
      say('A busy mind is like a glass of muddy water. When we stop stirring it, it begins to settle by itself.'),
      pause(5),
      say('Let your breath return to normal, and simply watch it.'),
      rest(),
      say('When a thought pulls you away, gently note it with a single word. Thinking. Then return to the breath.'),
      rest(1.5),
      say('If you notice a feeling, note that too. Worry. Restless. Tired. Then come back.'),
      rest(1.5),
      say('There is no need to push anything away. Each thought may come, and each thought may go.'),
      rest(1.5),
      say('Notice the space between thoughts. Even a short gap of stillness.'),
      rest(1.5),
      say('Now let go of noting. Rest with the breath, and let the water settle.'),
      rest(),
      say('Begin to notice the sounds in the room, and the feeling of your body.'),
      pause(5),
      say('Gently open your eyes. Notice if your mind feels a little clearer.'),
      pause(3),
      bell,
    ],
  },
  {
    id: 'unwind',
    title: 'Leave work at work',
    blurb: 'Close the working day, set down what is unfinished, and arrive in your evening.',
    technique: 'Letting go',
    category: 'stress',
    lengths: [5, 10],
    motif: 'peaks',
    palette: 'dusk',
    steps: [
      bell,
      say("The working day is done. Let's mark the moment, and let it go."),
      pause(3),
      say('Sit back, and close your eyes.'),
      pause(3),
      say('Take a deep breath in.'),
      pause(3),
      say('And sigh it out.'),
      pause(4),
      say('Think about what you got done today. Big or small, it counts.'),
      rest(),
      say('Now notice anything still on your mind. Unfinished tasks. Conversations. Simply acknowledge them.'),
      rest(),
      say('Imagine writing each one on a note, and leaving it on your desk until tomorrow.'),
      rest(),
      say(
        'Bring your attention to your body. Where are you holding today? Let your shoulders drop. Let your hands open.',
      ),
      rest(1.5),
      say('With each breath out, let a little more of the day drain away.'),
      rest(1.5),
      say("You've done enough for today. The evening is yours."),
      pause(4),
      say("When you're ready, open your eyes."),
      pause(2),
      bell,
    ],
  },
  {
    id: 'quiet-place',
    title: 'A quiet place',
    blurb: 'Picture a place where you feel safe and calm, and rest there for a while.',
    technique: 'Visualization',
    category: 'stress',
    lengths: [5, 10],
    motif: 'leaf',
    palette: 'sage',
    steps: [
      bell,
      say('Close your eyes, and take three slow, comfortable breaths.'),
      pause(12),
      say(
        'Imagine a place where you feel completely safe and calm. It can be real or imagined. A beach, a forest, a quiet room.',
      ),
      pause(6),
      say('Look around. What colours do you see? Notice the light.'),
      rest(),
      say('What can you hear? Maybe water, wind in the trees, or complete silence.'),
      rest(),
      say('Notice the temperature on your skin. The air. The ground beneath you.'),
      rest(),
      say('Breathe in, and imagine you can smell the air of this place.'),
      rest(),
      say('Rest here. This calm is always available to you, whenever you need it.'),
      rest(2),
      say('Slowly let the picture fade, and bring your attention back to the room.'),
      pause(5),
      say('Open your eyes, and bring the calm with you.'),
      pause(2),
      bell,
    ],
  },
  {
    id: 'deep-work',
    title: 'Before deep work',
    blurb: 'Clear the decks, train attention on one point, and step into your first task.',
    technique: 'Single-point focus',
    category: 'focus',
    lengths: [3, 5, 10],
    motif: 'spark',
    palette: 'slate',
    steps: [
      bell,
      say("Before you begin, let's clear some space. Sit tall, and close your eyes."),
      pause(3),
      say('Take a deep breath in.'),
      pause(3),
      say('And out.'),
      pause(3),
      say(
        "Notice any thoughts about what you need to do. Imagine placing each one on a shelf. They'll be there when you need them.",
      ),
      rest(),
      say('Now bring your attention to one single point: the breath at the tip of your nose.'),
      rest(1.5),
      say('Each time the mind wanders, return to that point. Every return trains your focus.'),
      rest(1.5),
      say("Now think of the one task you're about to begin. Picture the very first small step."),
      rest(),
      say('Take one more deep breath, and let it go.'),
      pause(4),
      say('Open your eyes, and start with that first step.'),
      pause(2),
      bell,
    ],
  },
  {
    id: 'silent-sit',
    title: 'Silent sit',
    blurb: 'No guidance, just a bell to begin and a bell to end. For when you know the way.',
    technique: 'Unguided',
    category: 'focus',
    lengths: [5, 10, 15, 20, 30],
    motif: 'enso',
    palette: 'slate',
    steps: [bell, say("Settle in. I'll ring the bell when the time is up."), rest(), bell],
  },
  {
    id: 'drift-off',
    title: 'Drift off',
    blurb: 'Let the day go, soften the body, and count slowly down toward sleep.',
    technique: 'Counting down',
    category: 'sleep',
    lengths: [10, 15, 20],
    motif: 'moon',
    palette: 'night',
    quietEnding: true,
    steps: [
      say('Get comfortable in bed, lying on your back if you can. Let your arms rest by your sides.'),
      pause(4),
      say('Take a deep breath in.'),
      pause(3),
      say('And a long, slow sigh out.'),
      pause(4),
      say('Once more. Breathe in.'),
      pause(3),
      say('And let the day go with the breath out.'),
      pause(6),
      say("There's nothing left to do today. Nowhere to be. This time is just for rest."),
      pause(6),
      say('Feel the weight of your body sinking into the mattress, a little heavier with each breath.'),
      rest(),
      say('Let your face relax. Your eyes. Your jaw. Your shoulders.'),
      rest(),
      say('Let your arms and hands grow heavy and warm.'),
      rest(),
      say('Let your legs and feet grow heavy, completely supported.'),
      rest(),
      say('If thoughts about today or tomorrow appear, let them drift past, like clouds across a night sky.'),
      rest(1.5),
      say("Now we'll count down slowly from ten. With each number, sink a little deeper into rest."),
      pause(4),
      say('Ten.'),
      pause(6),
      say('Nine.'),
      pause(6),
      say('Eight.'),
      pause(7),
      say('Seven.'),
      pause(7),
      say('Six.'),
      pause(8),
      say('Five.'),
      pause(8),
      say('Four.'),
      pause(9),
      say('Three.'),
      pause(9),
      say('Two.'),
      pause(10),
      say('One.'),
      pause(10),
      say("There's nothing more to do. Let yourself drift into sleep."),
      rest(3),
    ],
  },
  {
    id: 'kindness',
    title: 'Loving-kindness',
    blurb: 'Offer simple, warm wishes to someone you love, to yourself, and outward to everyone.',
    technique: 'Loving-kindness',
    category: 'kindness',
    lengths: [5, 10, 15],
    motif: 'heart',
    palette: 'rose',
    steps: [
      bell,
      say('Settle into a comfortable posture, and close your eyes.'),
      pause(3),
      say('Take a few relaxed breaths, letting your body soften.'),
      pause(10),
      say('Bring to mind someone who makes you smile easily. A friend, a family member, even a pet.'),
      pause(6),
      say(
        'Picture them in front of you, and silently offer these wishes. May you be happy. May you be well. May you be at ease.',
      ),
      rest(1.5),
      say('Now turn the same wishes toward yourself. May I be happy. May I be well. May I be at ease.'),
      rest(1.5),
      say("If that feels awkward, that's okay. Simply notice, and keep offering the wishes."),
      rest(),
      say("Now think of someone you see often but don't really know. A neighbour, or someone at the shop."),
      pause(5),
      say('May you be happy. May you be well. May you be at ease.'),
      rest(),
      say("If you'd like, think of someone you find difficult. Start small. May you be happy. May you be at ease."),
      rest(),
      say('Finally, let the wishes spread outward, to everyone, everywhere. May all beings be happy and at ease.'),
      rest(1.5),
      say('Let go of the words, and rest in whatever warmth you feel.'),
      rest(),
      say('Gently open your eyes.'),
      pause(2),
      bell,
    ],
  },
  {
    id: 'three-good-things',
    title: 'Three good things',
    blurb: 'Recall a small good moment, a person you are thankful for, and something right here.',
    technique: 'Gratitude',
    category: 'kindness',
    lengths: [3, 5, 10],
    motif: 'leaf',
    palette: 'amber',
    steps: [
      bell,
      say('Sit comfortably, and close your eyes. Take a slow breath in, and out.'),
      pause(6),
      say('Think of something small that went well recently. A warm drink, a kind message, a moment of sunshine.'),
      rest(),
      say('Picture it clearly. Where were you? What did you notice? How did it feel?'),
      rest(),
      say("Now think of a person you're grateful for. Silently thank them."),
      rest(),
      say('Finally, notice something about this moment you can appreciate. The breath. Rest. Simply being here.'),
      rest(),
      say('Let that feeling of appreciation fill the body, like warmth spreading outward.'),
      rest(),
      say('Take a deep breath, and open your eyes.'),
      pause(2),
      bell,
    ],
  },
  {
    id: 'morning-light',
    title: 'Morning light',
    blurb: 'Wake up the body, check in with how you feel, and choose how you want to show up today.',
    technique: 'Intention setting',
    category: 'morning',
    lengths: [3, 5, 10],
    motif: 'sun',
    palette: 'amber',
    steps: [
      bell,
      say('Good morning. Sit up comfortably, and let your eyes close.'),
      pause(3),
      say('Take a full breath in, and let the chest open.'),
      pause(3),
      say('And breathe out, letting go of any sleepiness.'),
      pause(4),
      say('Once more. In.'),
      pause(3),
      say('And out.'),
      pause(4),
      say('Notice the body as it is this morning. Rested, stiff, energetic, or slow. All of it is welcome.'),
      rest(),
      say('Follow the breath for a few moments, feeling it bring fresh energy into the body.'),
      rest(1.5),
      say('Now think of the day ahead. Not the whole list. Just the one thing that matters most.'),
      rest(),
      say('Ask yourself: how do I want to be today? Patient? Focused? Kind? Choose one word.'),
      rest(),
      say('Picture yourself carrying that word with you into the first task of the day.'),
      rest(),
      say('Take a deep breath in, and smile slightly as you breathe out.'),
      pause(4),
      say('Open your eyes. Your day starts now.'),
      pause(2),
      bell,
    ],
  },
];

export function findMeditation(id: string): Meditation | undefined {
  return MEDITATIONS.find((item) => item.id === id);
}

/** A comfortable guiding pace: about 130 words a minute, plus a breath after each line. */
export function speechSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.round((words / 2.15 + 0.8) * 10) / 10;
}

export const BELL_SECONDS = 5;

export type TimedStep = { kind: 'say' | 'silence' | 'bell'; text?: string; start: number; duration: number };
export type Timeline = { steps: TimedStep[]; total: number };

/** A breath after each recorded line before the next thing happens. */
export const AFTER_CLIP_SECONDS = 0.8;

/**
 * Lays the script out on a clock so the whole session lasts about `minutes`. `clipSeconds` gives a line's recorded
 * length when there is narration audio for it; otherwise its length is estimated from the word count.
 */
export function buildTimeline(
  meditation: Meditation,
  minutes: number,
  clipSeconds: (text: string) => number | undefined = () => undefined,
): Timeline {
  const lineSeconds = (text: string) => {
    const recorded = clipSeconds(text);
    return recorded === undefined ? speechSeconds(text) : recorded + AFTER_CLIP_SECONDS;
  };
  let fixed = 0;
  let weights = 0;
  for (const step of meditation.steps) {
    if (step.kind === 'say') fixed += lineSeconds(step.text);
    else if (step.kind === 'pause') fixed += step.seconds;
    else if (step.kind === 'bell') fixed += BELL_SECONDS;
    else weights += step.weight;
  }
  // Rests never collapse to nothing: even a short session gets a few quiet breaths in each.
  const flexible = Math.max(weights * 8, minutes * 60 - fixed);

  const steps: TimedStep[] = [];
  let clock = 0;
  for (const step of meditation.steps) {
    const duration =
      step.kind === 'say'
        ? lineSeconds(step.text)
        : step.kind === 'pause'
          ? step.seconds
          : step.kind === 'bell'
            ? BELL_SECONDS
            : (flexible * step.weight) / weights;
    const kind = step.kind === 'say' ? 'say' : step.kind === 'bell' ? 'bell' : 'silence';
    const previous = steps.at(-1);
    // Merge back-to-back silences into one.
    if (kind === 'silence' && previous?.kind === 'silence') previous.duration += duration;
    else steps.push({ kind, text: step.kind === 'say' ? step.text : undefined, start: clock, duration });
    clock += duration;
  }
  return { steps, total: clock };
}

/** Index of the step playing at `seconds`, or the last step once the session is over. */
export function stepIndexAt(timeline: Timeline, seconds: number): number {
  const index = timeline.steps.findIndex((step) => seconds < step.start + step.duration);
  return index === -1 ? timeline.steps.length - 1 : index;
}

/** The most recent spoken line at `seconds`, shown as a caption through the silence that follows it. */
export function captionAt(timeline: Timeline, seconds: number): string | null {
  const index = stepIndexAt(timeline, seconds);
  for (let i = index; i >= 0; i -= 1) {
    const step = timeline.steps[i]!;
    if (step.kind === 'say') return step.text ?? null;
    if (step.kind === 'bell') return null;
  }
  return null;
}

/** A suggestion that fits the time of day. */
export function pickForNow(hour: number, dayIndex: number): Meditation {
  const rotate = (ids: string[]) => findMeditation(ids[dayIndex % ids.length]!)!;
  if (hour >= 5 && hour < 11) return rotate(['morning-light', 'first-steps', 'three-good-things']);
  if (hour >= 11 && hour < 17) return rotate(['reset', 'deep-work', 'let-it-settle']);
  if (hour >= 17 && hour < 21) return rotate(['unwind', 'kindness', 'body-scan', 'quiet-place']);
  return findMeditation('drift-off')!;
}
