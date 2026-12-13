import type { ReactNode } from 'react';

type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  /** Render inside its own card (for page-level empty states) rather than inline. */
  card?: boolean;
  className?: string;
};

export function EmptyState({ title, description, icon, action, card = false, className = '' }: EmptyStateProps) {
  const classes = ['empty', card && 'card', className].filter(Boolean).join(' ');
  return (
    <div className={classes}>
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
