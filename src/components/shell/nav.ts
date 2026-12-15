import { CalendarDays, ChartColumn, Inbox, Settings, Sprout, Sun, Timer, Wind, type LucideIcon } from 'lucide-react';

export type NavItem = { href: string; label: string; icon: LucideIcon; count?: 'today' | 'inbox' };

export const PLAN_NAV: NavItem[] = [
  { href: '/', label: 'Today', icon: Sun, count: 'today' },
  { href: '/upcoming', label: 'Upcoming', icon: CalendarDays },
  { href: '/inbox', label: 'Inbox', icon: Inbox, count: 'inbox' },
];

export const WELLBEING_NAV: NavItem[] = [
  { href: '/focus', label: 'Focus', icon: Timer },
  { href: '/breathe', label: 'Breathe', icon: Wind },
  { href: '/habits', label: 'Habits', icon: Sprout },
];

export const REVIEW_NAV: NavItem = { href: '/review', label: 'Review', icon: ChartColumn };
export const SETTINGS_NAV: NavItem = { href: '/settings', label: 'Settings', icon: Settings };

/** Phone tab bar: the four most-used places. Everything else is one tap away under "More". */
export const TAB_NAV: NavItem[] = [PLAN_NAV[0]!, PLAN_NAV[1]!, WELLBEING_NAV[0]!, WELLBEING_NAV[2]!];

export function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
