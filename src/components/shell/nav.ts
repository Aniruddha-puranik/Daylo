import {
  CalendarDays,
  CalendarRange,
  ChartColumn,
  Flower2,
  Inbox,
  Settings,
  Sprout,
  Sun,
  Timer,
  Wind,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = { href: string; label: string; icon: LucideIcon; count?: 'today' | 'inbox' };

export const PLAN_NAV: NavItem[] = [
  { href: '/', label: 'Today', icon: Sun, count: 'today' },
  { href: '/upcoming', label: 'Upcoming', icon: CalendarDays },
  { href: '/calendar', label: 'Calendar', icon: CalendarRange },
  { href: '/inbox', label: 'Inbox', icon: Inbox, count: 'inbox' },
];

export const WELLBEING_NAV: NavItem[] = [
  { href: '/focus', label: 'Focus', icon: Timer },
  { href: '/meditate', label: 'Meditate', icon: Flower2 },
  { href: '/breathe', label: 'Breathe', icon: Wind },
  { href: '/habits', label: 'Habits', icon: Sprout },
];

export const REVIEW_NAV: NavItem = { href: '/review', label: 'Review', icon: ChartColumn };
export const SETTINGS_NAV: NavItem = { href: '/settings', label: 'Settings', icon: Settings };

const byHref = (href: string) => [...PLAN_NAV, ...WELLBEING_NAV].find((item) => item.href === href)!;

/** Phone tab bar: the four most-used places. Everything else is one tap away under "More". */
export const TAB_NAV: NavItem[] = [byHref('/'), byHref('/upcoming'), byHref('/focus'), byHref('/meditate')];

export function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
