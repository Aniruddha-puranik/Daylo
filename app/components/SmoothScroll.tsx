'use client';

import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ReactLenis, useLenis } from 'lenis/react';
import { useEffect, useState, type ReactNode } from 'react';
import 'lenis/dist/lenis.css';

/** Keeps GSAP ScrollTrigger positions in sync with Lenis' virtual scroll. */
function SyncScrollTrigger() {
  const lenis = useLenis();
  useEffect(() => {
    if (!lenis) return;
    const update = () => ScrollTrigger.update();
    lenis.on('scroll', update);
    return () => lenis.off('scroll', update);
  }, [lenis]);
  return null;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <ReactLenis
      root
      options={{ lerp: reducedMotion ? 1 : 0.09, smoothWheel: !reducedMotion, syncTouch: false, anchors: true }}
    >
      <SyncScrollTrigger />
      {children}
    </ReactLenis>
  );
}
