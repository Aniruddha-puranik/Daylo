'use client';

import { Moon, Settings, Sun } from 'lucide-react';
import { BrandMark } from '../BrandMark';
import { NotificationsMenu } from './NotificationsMenu';
import { useWorkspace } from './WorkspaceProvider';

export function Topbar() {
  const { section, navigate, dark, setDark, displayName } = useWorkspace();

  return (
    <header className="topbar">
      <div className="crumb">
        Workspace &nbsp;/&nbsp; <strong className="crumb-current">{section}</strong>
      </div>
      <div className="mobilebrand">
        <BrandMark onDark={dark} size="sm" />
      </div>
      <div className="topactions">
        <button type="button" className="iconbtn" aria-label="Toggle appearance" onClick={() => setDark(!dark)}>
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <NotificationsMenu />
        <button
          type="button"
          className="iconbtn top-settings"
          aria-label="Settings"
          title="Settings"
          onClick={() => navigate('Settings')}
        >
          <Settings size={17} />
        </button>
        <button
          type="button"
          className="avatar"
          aria-label={`Profile: ${displayName}`}
          onClick={() => navigate('Settings')}
        >
          {displayName.charAt(0).toUpperCase()}
        </button>
      </div>
    </header>
  );
}
