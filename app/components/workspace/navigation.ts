import {
  Activity,
  BookOpen,
  CalendarDays,
  Flower2,
  Home,
  Lightbulb,
  ListTodo,
  Settings,
  Target,
  Timer,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react';

export type WorkspaceSection =
  | 'Today'
  | 'Tasks'
  | 'Notes'
  | 'Goals'
  | 'Habits'
  | 'Insights'
  | 'Calendar'
  | 'Focus'
  | 'Meditation'
  | 'Automation'
  | 'Settings';

export type Section = 'Landing' | WorkspaceSection;

export type NavItem = { id: WorkspaceSection; icon: LucideIcon };

export const WORKSPACE_NAV: NavItem[] = [
  { id: 'Today', icon: Home },
  { id: 'Tasks', icon: ListTodo },
  { id: 'Notes', icon: BookOpen },
  { id: 'Goals', icon: Target },
  { id: 'Habits', icon: Activity },
  { id: 'Insights', icon: Lightbulb },
  { id: 'Calendar', icon: CalendarDays },
];

export const PERSONAL_NAV: NavItem[] = [
  { id: 'Focus', icon: Timer },
  { id: 'Meditation', icon: Flower2 },
  { id: 'Automation', icon: WandSparkles },
];

/** Sections in the phone bottom bar; everything else lives behind "More". */
export const MOBILE_NAV: NavItem[] = [
  { id: 'Today', icon: Home },
  { id: 'Tasks', icon: ListTodo },
  { id: 'Notes', icon: BookOpen },
  { id: 'Goals', icon: Target },
];

export const MOBILE_MORE_NAV: NavItem[] = [
  ...[...WORKSPACE_NAV, ...PERSONAL_NAV].filter((item) => !MOBILE_NAV.some((primary) => primary.id === item.id)),
  { id: 'Settings', icon: Settings },
];
