'use client';

import { Ellipsis, Hash, Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTimer } from '@/components/focus/TimerProvider';
import { Dialog } from '@/components/ui/Dialog';
import type { Project } from '@/lib/db/schema';
import { usePalette } from './CommandPalette';
import { isActive, PLAN_NAV, REVIEW_NAV, SETTINGS_NAV, TAB_NAV, WELLBEING_NAV } from './nav';
import styles from './MobileNav.module.css';

export function MobileNav({ projects }: { projects: Project[] | undefined }) {
  const pathname = usePathname();
  const palette = usePalette();
  const [more, setMore] = useState(false);
  const timer = useTimer();
  const timing = timer.state.status === 'running';
  const extra = [...PLAN_NAV, ...WELLBEING_NAV, REVIEW_NAV, SETTINGS_NAV].filter((item) => !TAB_NAV.includes(item));
  const inMore = extra.some((item) => isActive(pathname, item.href)) || pathname.startsWith('/projects/');
  const tucked = useTuckOnScroll();

  return (
    <>
      <button
        type="button"
        className={styles.fab}
        onClick={() => palette.open('add')}
        aria-label="New task"
        data-tour="fab"
        data-tucked={tucked || undefined}
      >
        <Plus aria-hidden="true" />
      </button>
      <nav className={styles.tabs} aria-label="Main">
        {TAB_NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={styles.tab}
            aria-current={isActive(pathname, item.href) ? 'page' : undefined}
            data-tour={`tab-${item.href}`}
          >
            <span className={styles.iconWrap}>
              <item.icon aria-hidden="true" />
              {item.href === '/focus' && timing && <span className={styles.badge} aria-label="Timer running" />}
            </span>
            <span>{item.label}</span>
          </Link>
        ))}
        <button
          type="button"
          className={styles.tab}
          aria-current={inMore ? 'page' : undefined}
          onClick={() => setMore(true)}
          data-tour="more"
        >
          <Ellipsis aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      <Dialog open={more} onClose={() => setMore(false)} title="More">
        <ul className={styles.more}>
          {extra.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={styles.moreLink} onClick={() => setMore(false)}>
                <item.icon aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        {projects && projects.length > 0 && (
          <>
            <p className={`eyebrow ${styles.moreHeading}`}>Projects</p>
            <ul className={styles.more}>
              {projects.map((project) => (
                <li key={project.id}>
                  <Link href={`/projects/${project.id}`} className={styles.moreLink} onClick={() => setMore(false)}>
                    <Hash aria-hidden="true" style={{ color: `var(--${project.color})` }} />
                    {project.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Dialog>
    </>
  );
}

/**
 * True while the page is being scrolled down, so the floating + slides out of the way of what is underneath; any
 * scroll up (or reaching the top) brings it back.
 */
function useTuckOnScroll(): boolean {
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 80 || y < last - 6) setTucked(false);
      else if (y > last + 6) setTucked(true);
      if (Math.abs(y - last) > 6) last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return tucked;
}
