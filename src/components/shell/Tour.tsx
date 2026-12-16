'use client';

import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { updateSettings } from '@/lib/db/wellbeing';
import { LAPTOP_TOUR, PHONE_QUERY, PHONE_TOUR } from './tour-steps';
import { LATEST_UPDATE } from '@/features/today/WhatsNew';
import styles from './Tour.module.css';

type Box = { top: number; left: number; width: number; height: number };

const PAD = 8;
const GAP = 14;
const EDGE = 12;
const SPRING = { type: 'spring', stiffness: 260, damping: 32 } as const;

function subscribePhone(onChange: () => void) {
  const media = window.matchMedia(PHONE_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/** The union of every visible element marked with one of the step's targets, padded. Null for a centred step. */
function measure(targets: string[]): Box | null {
  const rects = targets
    .flatMap((name) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)])
    .map((element) => element.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0);
  if (rects.length === 0) return null;
  const top = Math.min(...rects.map((rect) => rect.top)) - PAD;
  const left = Math.min(...rects.map((rect) => rect.left)) - PAD;
  const bottom = Math.max(...rects.map((rect) => rect.bottom)) + PAD;
  const right = Math.max(...rects.map((rect) => rect.right)) + PAD;
  return { top, left, width: right - left, height: bottom - top };
}

/** Puts the card beside the highlight (right of the sidebar on laptops, above or below on phones), on screen. */
function place(box: Box | null, card: { width: number; height: number }, phone: boolean) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!box) return { top: (vh - card.height) / 2, left: (vw - card.width) / 2 };
  const clampTop = (top: number) => Math.min(Math.max(top, EDGE), vh - card.height - EDGE);
  const clampLeft = (left: number) => Math.min(Math.max(left, EDGE), vw - card.width - EDGE);
  if (!phone && box.left + box.width + GAP + card.width < vw - EDGE) {
    return { top: clampTop(box.top), left: box.left + box.width + GAP };
  }
  const below = box.top + box.height + GAP;
  if (below + card.height < vh - EDGE) return { top: below, left: clampLeft(box.left) };
  return { top: clampTop(box.top - GAP - card.height), left: clampLeft(box.left + box.width / 2 - card.width / 2) };
}

/**
 * Guided first-run tour: a spotlight glides between parts of the real interface while a card explains each one.
 * Arrow keys move between steps and Escape skips. Finishing or skipping marks it as seen.
 */
export function Tour() {
  const phone = useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
  const steps = phone ? PHONE_TOUR : LAPTOP_TOUR;
  const [index, setIndex] = useState(0);
  const at = Math.min(index, steps.length - 1);
  const step = steps[at] ?? steps[0]!;
  const last = at === steps.length - 1;

  const [box, setBox] = useState<Box | null>(null);
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const layout = useCallback(() => {
    const next = measure(step.targets);
    setBox(next);
    const card = cardRef.current;
    if (card) setCardPos(place(next, { width: card.offsetWidth, height: card.offsetHeight }, phone));
  }, [step, phone]);

  useEffect(() => {
    // Measure after paint, then again whenever the window, the page or the card changes size.
    const frame = requestAnimationFrame(layout);
    const card = cardRef.current;
    const observer = new ResizeObserver(layout);
    if (card) observer.observe(card);
    window.addEventListener('resize', layout);
    window.addEventListener('scroll', layout, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', layout);
      window.removeEventListener('scroll', layout, true);
    };
  }, [layout]);

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
  }, [at]);

  // The tour already covers what is new, so the "What's new" note is marked as seen too.
  const finish = useCallback(() => void updateSettings({ toured: true, seenUpdate: LATEST_UPDATE }), []);
  const next = useCallback(() => (last ? finish() : setIndex(at + 1)), [at, last, finish]);
  const back = useCallback(() => setIndex(Math.max(0, at - 1)), [at]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') finish();
    else if (event.key === 'ArrowRight') next();
    else if (event.key === 'ArrowLeft') back();
    else if (event.key === 'Tab') {
      // Keep focus inside the card while the tour is open.
      const focusable = [...(cardRef.current?.querySelectorAll<HTMLElement>('button') ?? [])];
      const first = focusable[0];
      const end = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        end?.focus();
      } else if (!event.shiftKey && document.activeElement === end) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  return createPortal(
    <MotionConfig reducedMotion="user">
      <div className={styles.layer} onKeyDown={onKeyDown}>
        {/* Blocks clicks on the app behind the tour. */}
        <div className={styles.blocker} aria-hidden="true" />
        <motion.div
          className={styles.spot}
          aria-hidden="true"
          initial={false}
          animate={
            box
              ? { ...box, opacity: 1, borderRadius: 14 }
              : {
                  top: window.innerHeight / 2,
                  left: window.innerWidth / 2,
                  width: 0,
                  height: 0,
                  opacity: 1,
                  borderRadius: 999,
                }
          }
          transition={SPRING}
        />
        {box && (
          <motion.div
            key={`ring-${at}`}
            className={styles.ring}
            aria-hidden="true"
            style={box}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.25, duration: 0.4 }}
          />
        )}
        <motion.div
          ref={cardRef}
          className={styles.card}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-title"
          aria-describedby="tour-body"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: cardPos ? 1 : 0, scale: 1, top: cardPos?.top ?? 0, left: cardPos?.left ?? 0 }}
          transition={SPRING}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={`${phone}-${at}`}
              className={styles.text}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <p className={styles.count}>
                {at + 1} of {steps.length}
              </p>
              <h2 id="tour-title" className={`display ${styles.title}`}>
                {step.title}
              </h2>
              <p id="tour-body" className={styles.body}>
                {step.body}
              </p>
            </motion.div>
          </AnimatePresence>
          <div className={styles.dots} aria-hidden="true">
            {steps.map((_, dot) => (
              <span key={dot} className={styles.dot} data-on={dot === at || undefined} />
            ))}
          </div>
          <div className={styles.actions}>
            {at === 0 ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={finish}>
                Skip tour
              </button>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" onClick={back} aria-label="Previous step">
                <ArrowLeft aria-hidden="true" /> Back
              </button>
            )}
            <button ref={nextRef} type="button" className="btn btn-primary btn-sm" onClick={next}>
              {last ? (
                <>
                  <Check aria-hidden="true" /> Start planning
                </>
              ) : (
                <>
                  {at === 0 ? 'Show me around' : 'Next'} <ArrowRight aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </MotionConfig>,
    document.body,
  );
}
