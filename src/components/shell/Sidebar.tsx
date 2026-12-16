'use client';

import { Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useTimer } from '@/components/focus/TimerProvider';
import { ProjectDialog } from '@/components/projects/ProjectDialog';
import { Logo } from '@/components/ui/Logo';
import type { Project } from '@/lib/db/schema';
import { formatClock } from '@/lib/timer';
import { usePalette } from './CommandPalette';
import { isActive, PLAN_NAV, REVIEW_NAV, SETTINGS_NAV, WELLBEING_NAV, type NavItem } from './nav';
import styles from './Sidebar.module.css';

type Counts = { today: number; inbox: number; byProject: Map<string, number> };

function NavLink({ item, pathname, count }: { item: NavItem; pathname: string; count?: number }) {
  const active = isActive(pathname, item.href);
  return (
    <Link href={item.href} className={styles.link} aria-current={active ? 'page' : undefined}>
      <item.icon aria-hidden="true" />
      <span className={styles.label}>{item.label}</span>
      {count ? <span className={styles.count}>{count}</span> : null}
    </Link>
  );
}

export function Sidebar({ projects, counts }: { projects: Project[] | undefined; counts: Counts }) {
  const pathname = usePathname();
  const palette = usePalette();
  const timer = useTimer();
  const [creating, setCreating] = useState(false);
  const timerRunning = timer.state.status !== 'idle';

  return (
    <aside className={styles.sidebar} aria-label="Main">
      <div className={styles.brand}>
        <Link href="/" aria-label="Daylo, go to Today">
          <Logo />
        </Link>
      </div>

      <div className={styles.quick}>
        <button
          type="button"
          className={`btn btn-primary ${styles.add}`}
          onClick={() => palette.open('add')}
          data-tour="add"
        >
          <Plus aria-hidden="true" /> New task
          <span className={styles.shortcut}>N</span>
        </button>
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => palette.open('search')}
          aria-label="Search (Ctrl K)"
          data-tour="search"
        >
          <Search aria-hidden="true" />
        </button>
      </div>

      <nav className={styles.nav}>
        <ul data-tour="plan">
          {PLAN_NAV.map((item) => (
            <li key={item.href}>
              <NavLink item={item} pathname={pathname} count={item.count ? counts[item.count] : undefined} />
            </li>
          ))}
        </ul>

        <div className={styles.group} data-tour="projects">
          <div className={styles.groupHead}>
            <span className="eyebrow">Projects</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              onClick={() => setCreating(true)}
              aria-label="New project"
            >
              <Plus aria-hidden="true" />
            </button>
          </div>
          <ul>
            {projects?.map((project) => {
              const href = `/projects/${project.id}`;
              const active = pathname === href;
              return (
                <li key={project.id}>
                  <Link href={href} className={styles.link} aria-current={active ? 'page' : undefined}>
                    <span className={styles.projectDot}>
                      <span className="dot" style={{ '--dot': `var(--${project.color})` } as React.CSSProperties} />
                    </span>
                    <span className={styles.label}>{project.name}</span>
                    {counts.byProject.get(project.id) ? (
                      <span className={styles.count}>{counts.byProject.get(project.id)}</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
            {projects?.length === 0 && (
              <li>
                <button
                  type="button"
                  className={`${styles.link} ${styles.ghostLink}`}
                  onClick={() => setCreating(true)}
                >
                  <Plus aria-hidden="true" />
                  <span className={styles.label}>Add a project</span>
                </button>
              </li>
            )}
          </ul>
        </div>

        <div className={styles.group} data-tour="wellbeing">
          <div className={styles.groupHead}>
            <span className="eyebrow">Wellbeing</span>
          </div>
          <ul>
            {WELLBEING_NAV.map((item) => (
              <li key={item.href}>
                <NavLink item={item} pathname={pathname} />
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className={styles.bottom}>
        {timerRunning && (
          <Link href="/focus" className={styles.timer}>
            <span className={styles.pulse} data-paused={timer.state.status === 'paused' || undefined} />
            <span>{timer.state.mode === 'focus' ? 'Focusing' : 'On a break'}</span>
            <span className="tabular">{formatClock(timer.remaining)}</span>
          </Link>
        )}
        <ul data-tour="review">
          <li>
            <NavLink item={REVIEW_NAV} pathname={pathname} />
          </li>
          <li>
            <NavLink item={SETTINGS_NAV} pathname={pathname} />
          </li>
        </ul>
      </div>

      <ProjectDialog open={creating} onClose={() => setCreating(false)} />
    </aside>
  );
}
