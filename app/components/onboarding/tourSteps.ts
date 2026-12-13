import type { WorkspaceSection } from '../workspace/navigation';

export type TourStep = {
  page: WorkspaceSection;
  /** Comma-separated selectors; the first that matches is highlighted. Omit for a centred step. */
  target?: string;
  title: string;
  body: string;
};

export const TOUR_STEPS: TourStep[] = [
  {
    page: 'Today',
    title: 'Welcome to Daylo',
    body: 'A calm place for your tasks, habits, focus and a few deep breaths. Here’s a one-minute look around.',
  },
  {
    page: 'Today',
    target: '.stats',
    title: 'Your day at a glance',
    body: 'Tasks done, focus time, habit check-ins and goal progress, updated as you go.',
  },
  {
    page: 'Today',
    target: '.priority',
    title: 'One thing first',
    body: 'Your top open task lands here. “Focus on this” starts a timer for it.',
  },
  {
    page: 'Tasks',
    target: '.pagehead .button',
    title: 'Capture tasks',
    body: 'Add anything on your mind, set a priority, and tick it off when it’s done.',
  },
  {
    page: 'Habits',
    target: '.habitsgrid .card, .pagehead .button',
    title: 'Build small habits',
    body: 'Check in once a day. The dots show how your week is going.',
  },
  {
    page: 'Focus',
    target: '.focus-card',
    title: 'Protect your focus',
    body: 'Pick a length and a task, then let everything else wait until the timer ends.',
  },
  {
    page: 'Meditation',
    target: '.breathe-card',
    title: 'Pause and breathe',
    body: 'Follow a guided breathing exercise, with relaxing sounds if you like.',
  },
  {
    page: 'Today',
    target: '.assistant-launch',
    title: 'Ask Daylo',
    body: 'Your AI assistant helps plan your day, break down goals, or answer everyday questions.',
  },
  {
    page: 'Today',
    title: 'You’re all set',
    body: 'Everything stays private in this browser. You can replay this tour any time from Settings.',
  },
];

export type Rect = { top: number; left: number; width: number; height: number };
type Size = { width: number; height: number };
export type Placement = 'bottom' | 'top' | 'right' | 'left' | 'center' | 'dock';

export type TourLayout = {
  /** Highlight box around the target, or null for a centred step. */
  spotlight: Rect | null;
  card: { top: number; left: number; placement: Placement };
};

const EDGE = 12;
const PADDING = 8;
const GAP = 14;
const MOBILE_BREAKPOINT = 767;
/** Space reserved for the phone bottom navigation bar. */
const MOBILE_NAV_HEIGHT = 76;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Places the highlight and the explanation card. The card goes on the side of the target with
 * room for it (below, above, right, left); on phones, or when nothing fits, it docks to the
 * bottom of the screen.
 */
export function computeTourLayout(target: Rect | null, viewport: Size, card: Size): TourLayout {
  const mobile = viewport.width <= MOBILE_BREAKPOINT;
  const bottomLimit = viewport.height - (mobile ? MOBILE_NAV_HEIGHT : 0) - EDGE;

  if (!target) {
    return {
      spotlight: null,
      card: {
        top: Math.max(EDGE, (viewport.height - card.height) / 2),
        left: Math.max(EDGE, (viewport.width - card.width) / 2),
        placement: 'center',
      },
    };
  }

  // Pad the target, then clip it to the screen so tall sections still read as highlighted.
  const top = clamp(target.top - PADDING, EDGE / 2, viewport.height);
  const left = clamp(target.left - PADDING, EDGE / 2, viewport.width);
  const bottom = clamp(target.top + target.height + PADDING, top, viewport.height - EDGE / 2);
  const right = clamp(target.left + target.width + PADDING, left, viewport.width - EDGE / 2);
  const spotlight = { top, left, width: right - left, height: bottom - top };

  const centeredLeft = clamp(left + spotlight.width / 2 - card.width / 2, EDGE, viewport.width - card.width - EDGE);
  const centeredTop = clamp(top + spotlight.height / 2 - card.height / 2, EDGE, bottomLimit - card.height);

  const options: { placement: Placement; fits: boolean; top: number; left: number }[] = [
    { placement: 'bottom', fits: bottom + GAP + card.height <= bottomLimit, top: bottom + GAP, left: centeredLeft },
    { placement: 'top', fits: top - GAP - card.height >= EDGE, top: top - GAP - card.height, left: centeredLeft },
    {
      placement: 'right',
      fits: right + GAP + card.width <= viewport.width - EDGE,
      top: centeredTop,
      left: right + GAP,
    },
    { placement: 'left', fits: left - GAP - card.width >= EDGE, top: centeredTop, left: left - GAP - card.width },
  ];

  const chosen = mobile ? undefined : options.find((option) => option.fits);
  if (chosen) return { spotlight, card: { top: chosen.top, left: chosen.left, placement: chosen.placement } };

  return {
    spotlight,
    card: {
      top: bottomLimit - card.height,
      left: Math.max(EDGE, (viewport.width - card.width) / 2),
      placement: 'dock',
    },
  };
}
