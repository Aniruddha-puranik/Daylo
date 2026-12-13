'use client';

// Adapted from React Bits' BlurText component (MIT + Commons Clause).
// https://github.com/DavidHDev/react-bits/tree/main/src/ts-tailwind/TextAnimations/BlurText
import { MotionConfig, motion } from 'motion/react';
import { useMemo } from 'react';

type BlurTextProps = {
  text: string;
  className?: string;
  /** Delay between words, in milliseconds. */
  delay?: number;
  /** Duration of each word's reveal, in seconds. */
  duration?: number;
};

const EASE_OUT_CUBIC = [0.33, 1, 0.68, 1] as const;

/** Reveals text word by word. Screen readers get the full sentence once; motion respects the OS setting. */
export function BlurText({ text, className = '', delay = 75, duration = 0.55 }: BlurTextProps) {
  const words = useMemo(() => text.split(/\s+/), [text]);

  return (
    <MotionConfig reducedMotion="user">
      <span className={`blur-text ${className}`.trim()}>
        <span className="sr-only">{text}</span>
        {words.map((word, index) => (
          <motion.span
            aria-hidden="true"
            className="blur-word"
            key={`${word}-${index}`}
            initial={{ opacity: 0, y: 22, filter: 'blur(9px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration, delay: (index * delay) / 1000, ease: EASE_OUT_CUBIC }}
          >
            {word}
            {index < words.length - 1 ? ' ' : ''}
          </motion.span>
        ))}
      </span>
    </MotionConfig>
  );
}
