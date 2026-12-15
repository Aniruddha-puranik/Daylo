'use client';

import { MotionConfig } from 'motion/react';
import { usePathname } from 'next/navigation';
import { ViewTransition } from 'react';

/**
 * Pages glide in on navigation: the old page fades away quickly and the new one rises into place.
 * Uses the browser's View Transitions API through React, so browsers without it simply switch instantly.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    // reducedMotion="user": springs and fades become instant for people who ask their system for less motion.
    <MotionConfig reducedMotion="user">
      <ViewTransition key={pathname} enter="page-enter" exit="page-exit" default="none">
        <div>{children}</div>
      </ViewTransition>
    </MotionConfig>
  );
}
