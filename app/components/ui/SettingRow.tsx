import type { ReactNode } from 'react';

type SettingRowProps = {
  label: string;
  description?: string;
  /** The control on the right (switch, select, button…). */
  children: ReactNode;
  /** Render as a <label> so clicking the text toggles the control. Use for single inputs only. */
  asLabel?: boolean;
  className?: string;
};

/** Title and helper text on the left, a control on the right. Stacks on narrow screens. */
export function SettingRow({ label, description, children, asLabel = false, className = '' }: SettingRowProps) {
  const Wrapper = asLabel ? 'label' : 'div';
  return (
    <Wrapper className={`setting-row ${className}`.trim()}>
      <span className="setting-copy">
        <span className="setting-label">{label}</span>
        {description && <span className="setting-description">{description}</span>}
      </span>
      <span className="setting-control">{children}</span>
    </Wrapper>
  );
}
