'use client';

import { motion } from 'motion/react';

/** A tiny bar chart (a week of values) whose bars grow in one after another. */
export function MiniBars({
  values,
  labels,
  color = 'var(--brand)',
  highlightLast = true,
  height = 40,
}: {
  values: number[];
  labels?: string[];
  color?: string;
  highlightLast?: boolean;
  height?: number;
}) {
  const max = Math.max(1, ...values);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height }} aria-hidden="true">
      {values.map((value, index) => (
        <motion.span
          key={labels?.[index] ?? index}
          title={labels?.[index]}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ delay: 0.15 + index * 0.05, type: 'spring', stiffness: 140, damping: 18 }}
          style={{
            flex: 1,
            minWidth: 6,
            height: `${Math.max(8, (value / max) * 100)}%`,
            borderRadius: 4,
            transformOrigin: 'bottom',
            background:
              highlightLast && index === values.length - 1 ? color : `color-mix(in srgb, ${color} 32%, transparent)`,
          }}
        />
      ))}
    </div>
  );
}
