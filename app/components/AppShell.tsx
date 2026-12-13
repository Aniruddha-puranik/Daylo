'use client';

import { gsap } from 'gsap';
import { useLenis } from 'lenis/react';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { STORAGE_KEYS } from '@/lib/storage';
import { AssistantWidget } from './assistant/AssistantWidget';
import { Landing, type LandingDestination } from './landing/Landing';
import { NamePrompt } from './onboarding/NamePrompt';
import { Tour } from './onboarding/Tour';
import { TOUR_STEPS } from './onboarding/tourSteps';
import { ItemDialog } from './workspace/ItemDialog';
import type { Section, WorkspaceSection } from './workspace/navigation';
import { MobileNav, Sidebar } from './workspace/Sidebar';
import { Topbar } from './workspace/Topbar';
import { useWorkspace } from './workspace/WorkspaceProvider';
import { AutomationView } from './workspace/views/AutomationView';
import { CalendarView } from './workspace/views/CalendarView';
import { FocusView } from './workspace/views/FocusView';
import { MeditationView } from './workspace/views/MeditationView';
import { GoalsView } from './workspace/views/GoalsView';
import { HabitsView } from './workspace/views/HabitsView';
import { InsightsView } from './workspace/views/InsightsView';
import { NotesView } from './workspace/views/NotesView';
import { SettingsView } from './workspace/views/SettingsView';
import { TasksView } from './workspace/views/TasksView';
import { TodayView } from './workspace/views/TodayView';

type Onboarding = { stage: 'none' } | { stage: 'name' } | { stage: 'tour'; step: number };

const ENTRANCE_TARGETS =
  '.pagehead, .stats .card, .layout2 > *, .notesgrid .note, .goalgrid .goalcard, .habitsgrid .card, .focus-card, .automation-card, .calendar .day';

type HistoryState = { dayloSection?: Section } | null;

export function AppShell() {
  const { section, navigate, dark, dialog, toast, showToast, userName, setUserName } = useWorkspace();
  const lenis = useLenis();
  const mainRef = useRef<HTMLElement>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [onboarding, setOnboarding] = useState<Onboarding>({ stage: 'none' });

  // --- Onboarding ---------------------------------------------------------------------------
  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEYS.tourSeen) === 'true') return;
    let savedName = '';
    try {
      savedName = String(JSON.parse(localStorage.getItem(STORAGE_KEYS.userName) ?? '""'));
    } catch {
      // Unreadable name: ask again.
    }
    setOnboarding(savedName.trim() ? { stage: 'tour', step: 0 } : { stage: 'name' });
  }, []);

  const tourStep = onboarding.stage === 'tour' ? onboarding.step : null;
  useEffect(() => {
    if (tourStep !== null) navigate(TOUR_STEPS[tourStep].page);
  }, [tourStep, navigate]);

  function submitName(name: string) {
    if (name) setUserName(name);
    setOnboarding(
      localStorage.getItem(STORAGE_KEYS.tourSeen) === 'true' ? { stage: 'none' } : { stage: 'tour', step: 0 },
    );
  }

  function goToTourStep(step: number) {
    if (step >= TOUR_STEPS.length) {
      finishTour();
      return;
    }
    setOnboarding({ stage: 'tour', step: Math.max(0, step) });
  }

  function finishTour() {
    localStorage.setItem(STORAGE_KEYS.tourSeen, 'true');
    setOnboarding({ stage: 'none' });
  }

  // --- Navigation -----------------------------------------------------------------------------
  // Entering the workspace from the landing page pushes a history entry, so Back returns to it.
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => navigate((event.state as HistoryState)?.dayloSection ?? 'Landing');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [navigate]);

  function enterFromLanding(destination: LandingDestination) {
    const target: WorkspaceSection = destination === 'Assistant' ? 'Today' : destination;
    window.history.pushState(
      { dayloSection: target } satisfies HistoryState,
      '',
      `#workspace-${destination.toLowerCase()}`,
    );
    navigate(target);
    if (destination === 'Assistant') setAssistantOpen(true);

    if (lenis) lenis.scrollTo(0, { duration: 0.7 });
    else window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }

  // Gentle staggered entrance whenever a workspace section mounts.
  useEffect(() => {
    const root = mainRef.current;
    if (section === 'Landing' || !root || prefersReducedMotion()) return;
    const context = gsap.context(() => {
      const targets = root.querySelectorAll(ENTRANCE_TARGETS);
      if (targets.length) {
        gsap.from(targets, {
          autoAlpha: 0,
          y: 16,
          duration: 0.48,
          stagger: 0.04,
          ease: 'power2.out',
          clearProps: 'transform,opacity,visibility',
        });
      }
    }, root);
    return () => context.revert();
  }, [section]);

  // --- Render -----------------------------------------------------------------------------------
  function renderSection(): ReactNode {
    switch (section) {
      case 'Landing':
        return null;
      case 'Today':
        return <TodayView />;
      case 'Tasks':
        return <TasksView />;
      case 'Notes':
        return <NotesView />;
      case 'Goals':
        return <GoalsView />;
      case 'Habits':
        return <HabitsView />;
      case 'Insights':
        return <InsightsView />;
      case 'Calendar':
        return <CalendarView />;
      case 'Focus':
        return <FocusView />;
      case 'Meditation':
        return <MeditationView />;
      case 'Automation':
        return <AutomationView />;
      case 'Settings':
        return (
          <SettingsView onStartTour={() => goToTourStep(0)} onDataCleared={() => setOnboarding({ stage: 'name' })} />
        );
    }
  }

  return (
    <main ref={mainRef} className={dark ? 'darkmode' : ''}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {section === 'Landing' ? (
        <Landing dark={dark} onEnter={enterFromLanding} />
      ) : (
        <>
          <div className="shell">
            <Sidebar />
            <div className="workspace">
              <Topbar />
              <div id="main-content" tabIndex={-1} className="main">
                {renderSection()}
              </div>
              <MobileNav />
            </div>
          </div>
          <AssistantWidget
            open={assistantOpen}
            onOpen={() => setAssistantOpen(true)}
            onClose={() => setAssistantOpen(false)}
          />
        </>
      )}

      {toast && (
        <div role="status" className="toast">
          {toast}
          <button type="button" className="iconbtn" aria-label="Dismiss notification" onClick={() => showToast('')}>
            <X size={14} />
          </button>
        </div>
      )}

      {onboarding.stage === 'name' && <NamePrompt onSubmit={submitName} />}

      {onboarding.stage === 'tour' && (
        <Tour
          step={onboarding.step}
          name={userName.trim()}
          onBack={() => goToTourStep(onboarding.step - 1)}
          onNext={() => goToTourStep(onboarding.step + 1)}
          onSkip={finishTour}
        />
      )}

      {dialog && (
        <ItemDialog key={dialog.kind === 'note' ? `note-${dialog.note?.id ?? 'new'}` : dialog.kind} dialog={dialog} />
      )}
    </main>
  );
}
