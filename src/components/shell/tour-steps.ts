/**
 * The guided tour, in two versions: laptops get the sidebar and keyboard shortcuts, phones get the tab bar, the +
 * button and More. Each step spotlights the elements marked with matching `data-tour` attributes (several are
 * merged into one highlight); a step with no targets is a centred card.
 */

export type TourStep = { title: string; body: string; targets: string[] };

/** Matches the breakpoint where the sidebar gives way to the phone tab bar (AppShell.module.css). */
export const PHONE_QUERY = '(max-width: 860px)';

export const LAPTOP_TOUR: TourStep[] = [
  {
    title: 'Welcome to Daylo',
    body: 'A one-minute look at where everything lives. You can skip it and replay it any time from Settings.',
    targets: [],
  },
  {
    title: 'Add anything, fast',
    body: 'Click New task or press N anywhere. Type it the way you would say it, like “Call Sam tomorrow 4pm !1 #work”: dates, repeats, priority and projects are understood.',
    targets: ['add'],
  },
  {
    title: 'Search and jump',
    body: 'Press Ctrl K (⌘ K on a Mac) to find any task, open any page or run a command, like switching to dark mode.',
    targets: ['search'],
  },
  {
    title: 'Your day and your week',
    body: 'Today shows what is due and overdue, with Plan my day to lay it out as time blocks. Upcoming is the week ahead, Calendar lets you drag tasks onto times, and Inbox keeps tasks without a date.',
    targets: ['plan'],
  },
  {
    title: 'Projects',
    body: 'Group tasks by area, like Work or Home. Add one with the + next to Projects, or type #name when adding a task.',
    targets: ['projects'],
  },
  {
    title: 'Look after yourself',
    body: 'Focus is a timer that keeps running while you move around. Meditate has guided sessions with a calm voice, Breathe has short exercises and Habits keeps your streaks, including counted ones like 8 glasses of water.',
    targets: ['wellbeing'],
  },
  {
    title: 'Look back and set up',
    body: 'Review sums up your week, including how it felt. Settings holds the theme, reminders (with a calendar export so they ring even when Daylo is closed), backups and the optional AI key.',
    targets: ['review'],
  },
  {
    title: 'You are all set',
    body: 'Everything stays on this device. Each day, the short check-in on Today tracks your mood and energy. Tip: install Daylo from your browser’s address bar to open it like an app, even offline.',
    targets: [],
  },
];

export const PHONE_TOUR: TourStep[] = [
  {
    title: 'Welcome to Daylo',
    body: 'A quick look at where everything lives. Skip it any time; you can replay it from Settings.',
    targets: [],
  },
  {
    title: 'Add anything',
    body: 'Tap + to add a task. Write it naturally, like “Gym every Monday 7am”, and Daylo sets the date and repeat for you.',
    targets: ['fab'],
  },
  {
    title: 'Today and Upcoming',
    body: 'Today is your day, with Plan my day to lay it out as time blocks and a short daily check-in. Upcoming shows the week ahead.',
    targets: ['tab-/', 'tab-/upcoming'],
  },
  {
    title: 'Focus and Meditate',
    body: 'A focus timer that keeps running while you use the app, and guided meditations with a calm voice.',
    targets: ['tab-/focus', 'tab-/meditate'],
  },
  {
    title: 'Everything else',
    body: 'Calendar (press and hold a task to drag it onto a time), Inbox, Breathe, Habits, your weekly Review, Settings and your projects are under More.',
    targets: ['more'],
  },
  {
    title: 'You are all set',
    body: 'Tip: use your browser’s Share or menu button and choose “Add to Home Screen” to open Daylo like an app, even offline.',
    targets: [],
  },
];
