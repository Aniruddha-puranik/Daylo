'use client';

import { motion } from 'motion/react';
import { useId } from 'react';
import styles from './Segmented.module.css';

type Option<T extends string> = { value: T; label: string };

/** A row of mutually exclusive options. The selected one sits on a solid pill that glides to each new choice. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className={styles.group} role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            className={styles.option}
            onClick={() => onChange(option.value)}
          >
            {selected && (
              <motion.span
                layoutId={`segmented-${id}`}
                className={styles.pill}
                transition={{ type: 'spring', stiffness: 520, damping: 36 }}
              />
            )}
            <span className={styles.label}>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
