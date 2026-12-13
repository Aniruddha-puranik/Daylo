'use client';

import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { TOUR_STEPS, computeTourLayout, type TourLayout } from './tourSteps';

type TourProps = {
  step: number;
  name: string;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
};

/** Gives the destination page a moment to render before measuring it. */
const SETTLE_MS = 60;
const SCROLL_SETTLE_MS = 420;
/** Pages animate in when shown; keep tracking the target until that has finished. */
const TRACK_MS = 1100;
const MOBILE_BREAKPOINT = 767;
const TOP_CLEARANCE = 84;

function findTarget(selectors: string | undefined): HTMLElement | null {
  if (!selectors) return null;
  for (const selector of selectors.split(',')) {
    const element = document.querySelector<HTMLElement>(selector.trim());
    if (element) return element;
  }
  return null;
}

/** Scrolls the target into a comfortable spot. Returns true if a scroll was needed. */
function bringIntoView(target: HTMLElement, cardHeight: number): boolean {
  const rect = target.getBoundingClientRect();
  const mobile = window.innerWidth <= MOBILE_BREAKPOINT;
  // On phones the card docks at the bottom, so keep the target in the upper part of the screen.
  const visibleBottom = window.innerHeight - (mobile ? cardHeight + 100 : 24);
  if (rect.top >= TOP_CLEARANCE && rect.top < visibleBottom - Math.min(rect.height, 120)) return false;

  const desiredTop = mobile ? TOP_CLEARANCE : Math.max(TOP_CLEARANCE, (window.innerHeight - rect.height) / 2);
  window.scrollTo({
    top: Math.max(0, window.scrollY + rect.top - desiredTop),
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
  return true;
}

export function Tour({ step, name, onBack, onNext, onSkip }: TourProps) {
  const [layout, setLayout] = useState<TourLayout | null>(null);
  const cardRef = useRef<HTMLElement>(null);
  const current = TOUR_STEPS[step];
  const isFirst = step === 0;
  const isLast = step === TOUR_STEPS.length - 1;
  const title = isFirst && name ? `Welcome to Daylo, ${name}` : current.title;

  // Measure the target and position everything; keep it in place on resize and scroll.
  useLayoutEffect(() => {
    let timer = 0;
    let frame = 0;
    let trackFrame = 0;

    const measure = () => {
      const card = cardRef.current;
      if (!card) return;
      const target = findTarget(current.target);
      setLayout(
        computeTourLayout(
          target?.getBoundingClientRect() ?? null,
          { width: window.innerWidth, height: window.innerHeight },
          { width: card.offsetWidth, height: card.offsetHeight },
        ),
      );
    };

    // Follow the target every frame for a moment, so entrance animations and smooth scrolling
    // never leave the highlight behind.
    const track = (until: number) => {
      measure();
      if (performance.now() < until) trackFrame = requestAnimationFrame(() => track(until));
    };

    const settle = () => {
      const target = findTarget(current.target);
      const scrolled = target ? bringIntoView(target, cardRef.current?.offsetHeight ?? 200) : false;
      track(performance.now() + TRACK_MS + (scrolled ? SCROLL_SETTLE_MS : 0));
    };

    const onViewportChange = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    timer = window.setTimeout(settle, SETTLE_MS);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, { passive: true });
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(trackFrame);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange);
    };
  }, [current]);

  // Move keyboard focus to the card on every step so screen readers announce it.
  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onSkip();
      else if (event.key === 'ArrowRight') onNext();
      else if (event.key === 'ArrowLeft' && step > 0) onBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, onBack, onNext, onSkip]);

  const spotlight = layout?.spotlight ?? null;

  return (
    <div className={`tour ${spotlight ? '' : 'is-centered'}`}>
      {/* Blocks clicks on the page underneath while the tour is open. */}
      <div className="tour-blocker" aria-hidden="true" />
      <div
        className="tour-spotlight"
        aria-hidden="true"
        style={spotlight ?? { top: '50%', left: '50%', width: 0, height: 0 }}
      />

      <section
        ref={cardRef}
        className={`tour-card placement-${layout?.card.placement ?? 'center'} ${layout ? 'is-ready' : ''}`}
        style={layout ? { top: layout.card.top, left: layout.card.left } : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        tabIndex={-1}
      >
        <div className="tour-card-head">
          <span className="tour-step-count">
            {isFirst || isLast ? 'Quick tour' : `${step} of ${TOUR_STEPS.length - 2}`}
          </span>
          {!isLast && (
            <button type="button" className="iconbtn tour-close" aria-label="Skip tour" onClick={onSkip}>
              <X size={16} />
            </button>
          )}
        </div>

        <div className="tour-copy" key={step}>
          <h2 id="tour-title">{title}</h2>
          <p id="tour-body">{current.body}</p>
        </div>

        <div className="tour-footer">
          <div className="tour-dots" aria-hidden="true">
            {TOUR_STEPS.map((item, index) => (
              <i key={item.title} className={index === step ? 'active' : index < step ? 'seen' : ''} />
            ))}
          </div>
          <div className="tour-actions">
            {isFirst ? (
              <button type="button" className="button outline small" onClick={onSkip}>
                Not now
              </button>
            ) : (
              !isLast && (
                <button type="button" className="button outline small" aria-label="Back" onClick={onBack}>
                  <ArrowLeft size={14} />
                </button>
              )
            )}
            <button type="button" className="button small" onClick={onNext}>
              {isFirst ? 'Show me around' : isLast ? 'Start my day' : 'Next'}
              {!isLast && <ArrowRight size={14} />}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
