'use client';

import { AppShell } from './components/AppShell';
import { WorkspaceProvider } from './components/workspace/WorkspaceProvider';

export default function HomePage() {
  return (
    <WorkspaceProvider>
      <AppShell />
    </WorkspaceProvider>
  );
}
