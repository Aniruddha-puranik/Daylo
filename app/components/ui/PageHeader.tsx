import type { ReactNode } from 'react';

type PageHeaderProps = { title: string; subtitle: string; actions?: ReactNode };

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="pagehead">
      <div>
        <h1 className="sectiontitle">{title}</h1>
        <div className="subtle">{subtitle}</div>
      </div>
      {actions}
    </div>
  );
}
