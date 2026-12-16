'use client';

import { CalendarPlus, CalendarRange, ListChecks, Smile, Sparkles, Sprout, X, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { updateSettings } from '@/lib/db/wellbeing';
import styles from './WhatsNew.module.css';

/**
 * Bump this when adding a new note below. People who finished the tour before see the note once on Today; people
 * who take the tour afterwards skip it, because the tour already covers the same ground.
 */
export const LATEST_UPDATE = 1;

const ITEMS: { icon: LucideIcon; title: string; body: string; href?: string }[] = [
  {
    icon: CalendarRange,
    title: 'Calendar',
    body: 'Drag tasks onto a time, resize them, or click an empty slot to add one.',
    href: '/calendar',
  },
  { icon: Sprout, title: 'Counted habits', body: 'Goals like 8 glasses of water, one tap at a time.', href: '/habits' },
  { icon: ListChecks, title: 'Steps', body: 'Break a task into a checklist from its details panel.' },
  { icon: Smile, title: 'Daily check-in', body: 'Mood, energy and a line about your day, with trends in Review.' },
  {
    icon: CalendarPlus,
    title: 'Reminders when closed',
    body: 'Export tasks to your calendar app so its alerts ring even when Daylo is closed.',
    href: '/settings',
  },
];

export function WhatsNew() {
  const dismiss = () => void updateSettings({ seenUpdate: LATEST_UPDATE });
  return (
    <motion.section
      className={`card ${styles.card}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      aria-labelledby="whats-new-title"
    >
      <div className={styles.head}>
        <span className={styles.badge}>
          <Sparkles aria-hidden="true" />
        </span>
        <h2 id="whats-new-title" className={styles.title}>
          New in Daylo
        </h2>
        <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={dismiss} aria-label="Dismiss">
          <X aria-hidden="true" />
        </button>
      </div>
      <ul className={styles.list}>
        {ITEMS.map((item) => {
          const content = (
            <>
              <item.icon aria-hidden="true" />
              <span>
                <strong>{item.title}.</strong> {item.body}
              </span>
            </>
          );
          return (
            <li key={item.title}>
              {item.href ? (
                <Link href={item.href} className={styles.item} onClick={dismiss}>
                  {content}
                </Link>
              ) : (
                <span className={styles.item}>{content}</span>
              )}
            </li>
          );
        })}
      </ul>
      <div className={styles.actions}>
        <button type="button" className="btn btn-primary btn-sm" onClick={dismiss}>
          Got it
        </button>
      </div>
    </motion.section>
  );
}
