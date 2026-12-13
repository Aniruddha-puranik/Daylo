'use client';

import { ChevronRight, Menu, Settings } from 'lucide-react';
import { useRef, useState } from 'react';
import { useDismiss } from '@/app/hooks/useDismiss';
import { BrandMark } from '../BrandMark';
import { MOBILE_MORE_NAV, MOBILE_NAV, PERSONAL_NAV, WORKSPACE_NAV, type NavItem } from './navigation';
import { useWorkspace } from './WorkspaceProvider';

function NavButton({ item }: { item: NavItem }) {
  const { section, navigate } = useWorkspace();
  const active = section === item.id;
  return (
    <button
      type="button"
      className={`navitem ${active ? 'active' : ''}`}
      aria-current={active ? 'page' : undefined}
      onClick={() => navigate(item.id)}
    >
      <item.icon size={18} aria-hidden="true" />
      <span className="navitem-label">{item.id}</span>
    </button>
  );
}

export function Sidebar() {
  const { section, navigate, displayName } = useWorkspace();

  return (
    <aside className="sidebar">
      <div className="brand">
        <BrandMark onDark />
      </div>

      <nav aria-label="Workspace">
        <div className="navlabel">WORKSPACE</div>
        {WORKSPACE_NAV.map((item) => (
          <NavButton key={item.id} item={item} />
        ))}
        <div className="navlabel navlabel-spaced">PERSONAL</div>
        {PERSONAL_NAV.map((item) => (
          <NavButton key={item.id} item={item} />
        ))}
      </nav>

      <div className="sidebarbottom">
        <button
          type="button"
          className={`navitem ${section === 'Settings' ? 'active' : ''}`}
          aria-current={section === 'Settings' ? 'page' : undefined}
          onClick={() => navigate('Settings')}
        >
          <Settings size={18} aria-hidden="true" />
          <span className="navitem-label">Settings</span>
        </button>
        <button type="button" className="profile" onClick={() => navigate('Settings')}>
          <span className="avatar" aria-hidden="true">
            {displayName.charAt(0).toUpperCase()}
          </span>
          <span className="profile-text">
            <strong className="profile-name">{displayName}</strong>
            <small>Personal workspace</small>
          </span>
          <ChevronRight size={15} className="profile-more" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const { section, navigate } = useWorkspace();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  useDismiss(moreRef, moreOpen, () => setMoreOpen(false));
  const moreActive = MOBILE_MORE_NAV.some((item) => item.id === section);

  return (
    <nav className="mobilebottom" aria-label="Primary">
      {MOBILE_NAV.map((item) => (
        <button
          type="button"
          key={item.id}
          className={section === item.id ? 'active' : ''}
          aria-current={section === item.id ? 'page' : undefined}
          onClick={() => navigate(item.id)}
        >
          <item.icon size={20} aria-hidden="true" />
          <span>{item.id}</span>
        </button>
      ))}
      <div className="mobile-more" ref={moreRef}>
        <button
          type="button"
          className={moreActive ? 'active' : ''}
          aria-expanded={moreOpen}
          aria-haspopup="menu"
          onClick={() => setMoreOpen((open) => !open)}
        >
          <Menu size={20} aria-hidden="true" />
          <span>More</span>
        </button>
        {moreOpen && (
          <div className="mobile-more-menu" role="menu" aria-label="More sections">
            {MOBILE_MORE_NAV.map((item) => (
              <button
                type="button"
                role="menuitem"
                key={item.id}
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => {
                  navigate(item.id);
                  setMoreOpen(false);
                }}
              >
                <item.icon size={17} aria-hidden="true" />
                {item.id}
              </button>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
