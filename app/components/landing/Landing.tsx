'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Activity, ArrowRight, CalendarDays, Focus, ListTodo, Sparkles, Target } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { BlurText } from '../BlurText';
import { BrandMark } from '../BrandMark';
import type { WorkspaceSection } from '../workspace/navigation';

/** Where a landing-page link leads: a workspace section, or straight into the assistant. */
export type LandingDestination = WorkspaceSection | 'Assistant';

type Feature = { icon: ReactNode; title: string; description: string; target: LandingDestination };

const FEATURES: Feature[] = [
  {
    icon: <CalendarDays />,
    title: 'Plan your day',
    description: 'Turn a full list into a thoughtful, achievable plan.',
    target: 'Today',
  },
  {
    icon: <ListTodo />,
    title: 'Tasks & notes',
    description: 'Keep your next steps and passing thoughts close by.',
    target: 'Tasks',
  },
  {
    icon: <Target />,
    title: 'Goals & habits',
    description: 'Make progress visible, without adding pressure.',
    target: 'Goals',
  },
  {
    icon: <Focus />,
    title: 'Focus time',
    description: 'Protect a little space for one thing at a time.',
    target: 'Focus',
  },
  {
    icon: <Sparkles />,
    title: 'AI assistance',
    description: 'Get planning help and thoughtful summaries on request.',
    target: 'Assistant',
  },
  {
    icon: <Activity />,
    title: 'Personal insights',
    description: 'Notice patterns that help you feel and work better.',
    target: 'Insights',
  },
];

type LandingProps = { dark: boolean; onEnter: (destination: LandingDestination) => void };

export function Landing({ dark, onEnter }: LandingProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;
    gsap.registerPlugin(ScrollTrigger);

    const context = gsap.context(() => {
      gsap.from(root.querySelectorAll('.landhero > *, .landing-cta-inner'), {
        autoAlpha: 0,
        y: 16,
        duration: 0.48,
        stagger: 0.04,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
      });
      gsap.utils.toArray<HTMLElement>('.feature, .landing-story').forEach((element) =>
        gsap.fromTo(
          element,
          { autoAlpha: 0, y: 26 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.65,
            ease: 'power2.out',
            scrollTrigger: { trigger: element, start: 'top 88%', once: true },
          },
        ),
      );
    }, root);
    return () => context.revert();
  }, []);

  const enterWorkspace = () => onEnter('Today');

  return (
    <div className="landing" ref={rootRef}>
      <nav className="landnav" aria-label="Daylo">
        <div className="brand landbrand">
          <BrandMark onDark={dark} size="lg" />
        </div>
        <div className="toolbar">
          <button type="button" className="button outline small" onClick={enterWorkspace}>
            Open workspace
          </button>
          <button type="button" className="button small" onClick={enterWorkspace}>
            Explore Daylo <ArrowRight size={14} />
          </button>
        </div>
      </nav>

      <section className="landhero">
        <div className="hero-copy">
          <span className="pill">A LITTLE MORE ROOM TO THINK</span>
          <h1>
            <BlurText text="Make space for what matters." />
          </h1>
          <p>
            Bring your tasks, notes, goals, and focus time together in one calm workspace. Get a hand from AI whenever
            you need it.
          </p>
          <div className="heroactions">
            <button type="button" className="button lime" onClick={enterWorkspace}>
              Explore the workspace <ArrowRight size={15} />
            </button>
            <a className="button outline" href="#features">
              See what’s inside
            </a>
          </div>
          <div className="hero-note">Private by default · Your work stays in this browser</div>
        </div>
        <div className="hero-art" role="img" aria-label="A calm desk by a sunlit window">
          <div className="art-caption">
            <span className="art-dot" /> A clearer way to plan your day
          </div>
        </div>
      </section>

      <section className="landingfeatures" id="features">
        <div className="section-kicker">A GENTLER PRODUCTIVITY SPACE</div>
        <h2>One place for the day ahead.</h2>
        <p className="section-subtitle">A thoughtful set of tools for your real life and real work.</p>

        <div className="features">
          {FEATURES.map(({ icon, title, description, target }) => (
            <a
              className="feature"
              key={target}
              href={`#workspace-${target.toLowerCase()}`}
              onClick={(event) => {
                event.preventDefault();
                onEnter(target);
              }}
            >
              <span className="featureicon">{icon}</span>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="feature-link-hint" aria-hidden="true">
                Explore feature <ArrowRight size={14} />
              </span>
            </a>
          ))}
        </div>

        <div className="landing-story">
          <img src="/daylo-planner.webp" alt="Open paper planner and green pen in warm morning light" loading="lazy" />
          <div>
            <div className="section-kicker">A LITTLE MORE CLARITY</div>
            <h2>Good plans leave room to breathe.</h2>
            <p>Choose what matters today, keep ideas close, and make progress at a pace that works for you.</p>
            <button type="button" className="button" onClick={enterWorkspace}>
              Open your workspace <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      <section className="landing-cta">
        <div className="landing-cta-inner">
          <BrandMark onDark size="lg" />
          <h2>Make every day count.</h2>
          <p>Start with a simple workspace. Keep what helps. Adjust the rest as you go.</p>
          <button type="button" className="button lime" onClick={enterWorkspace}>
            Explore Daylo <ArrowRight size={14} />
          </button>
        </div>
      </section>

      <footer className="footer">
        <BrandMark onDark={dark} size="sm" />
        <span>Make every day count.</span>
      </footer>
    </div>
  );
}
