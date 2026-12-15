import type { LucideIcon } from 'lucide-react';
import styles from './EmptyState.module.css';

export function EmptyState({
  icon: Icon,
  art,
  title,
  children,
  action,
}: {
  icon?: LucideIcon;
  /** An illustration from `components/art`, shown instead of the icon. */
  art?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className={`${styles.empty} rise`}>
      {art ? (
        <div className={styles.art}>{art}</div>
      ) : (
        Icon && (
          <span className={styles.icon}>
            <Icon aria-hidden="true" />
          </span>
        )
      )}
      <h3 className={styles.title}>{title}</h3>
      {children && <p className={styles.text}>{children}</p>}
      {action}
    </div>
  );
}
