'use client';

import { Check, MoreHorizontal } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useDismiss } from '@/app/hooks/useDismiss';

export type MenuItem = { label: string; onSelect: () => void; checked?: boolean; danger?: boolean };
export type MenuGroup = { heading?: string; items: MenuItem[] };

type ItemMenuProps = {
  /** Accessible name of the trigger button, e.g. "Options for Buy milk". */
  label: string;
  /** Accessible name of the open menu. */
  menuLabel?: string;
  groups: MenuGroup[];
};

/** The "•••" overflow menu used on cards and rows. Closes on selection, Escape, or outside click. */
export function ItemMenu({ label, menuLabel, groups }: ItemMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(rootRef, open, close);

  return (
    <div className="item-actions" ref={rootRef}>
      <button
        type="button"
        className="iconbtn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal size={17} />
      </button>
      {open && (
        <div className="item-menu" role="menu" aria-label={menuLabel}>
          {groups.map((group, index) => (
            <div role="group" key={group.heading ?? index}>
              {group.heading && <span className="item-menu-label">{group.heading}</span>}
              {group.items.map((item) => (
                <button
                  type="button"
                  key={item.label}
                  role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
                  aria-checked={item.checked}
                  className={item.danger ? 'danger' : undefined}
                  onClick={() => {
                    item.onSelect();
                    close();
                  }}
                >
                  {item.label}
                  {item.checked && <Check size={13} aria-hidden="true" />}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
