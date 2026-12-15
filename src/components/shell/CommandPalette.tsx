'use client';

import { CornerDownLeft, Hash, Moon, Plus, Search, Sparkles, Timer, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ParsedPreview, useParsed } from '@/components/tasks/TaskComposer';
import { useTaskDetail } from '@/components/tasks/TaskDetailProvider';
import { useTaskActions } from '@/components/tasks/useTaskActions';
import { Dialog } from '@/components/ui/Dialog';
import { formatDay } from '@/lib/dates';
import { useProjects, useTasks, useToday } from '@/lib/db/hooks';
import { searchTasks } from '@/lib/select';
import { applyTheme, readTheme, resolveTheme } from '@/lib/theme';
import { PLAN_NAV, REVIEW_NAV, SETTINGS_NAV, WELLBEING_NAV } from './nav';
import styles from './CommandPalette.module.css';

type Mode = 'add' | 'search';
type PaletteApi = { open: (mode?: Mode) => void };
type Item = {
  id: string;
  icon: LucideIcon;
  label: string;
  hint?: string;
  dot?: string;
  run: () => void | Promise<unknown>;
};

const PaletteContext = createContext<PaletteApi | null>(null);

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export function PaletteProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const api = useMemo<PaletteApi>(() => ({ open: (next = 'search') => setMode(next) }), []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setMode((current) => (current ? null : 'search'));
      } else if (!event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event.target)) {
        if (event.key === 'q' || event.key === 'n') {
          event.preventDefault();
          setMode('add');
        } else if (event.key === '/') {
          event.preventDefault();
          setMode('search');
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Keep the last view on screen while the menu fades out; the Dialog unmounts it afterwards, so it opens fresh.
  const [shown, setShown] = useState(mode);
  if (mode && mode !== shown) setShown(mode);

  return (
    <PaletteContext.Provider value={api}>
      {children}
      <Dialog open={mode !== null} onClose={() => setMode(null)} title="Command menu" hideTitle variant="palette">
        {shown && <Palette mode={shown} onClose={() => setMode(null)} />}
      </Dialog>
    </PaletteContext.Provider>
  );
}

export function usePalette(): PaletteApi {
  const api = useContext(PaletteContext);
  if (!api) throw new Error('usePalette must be used inside <PaletteProvider>');
  return api;
}

function Palette({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const router = useRouter();
  const tasks = useTasks();
  const projects = useProjects();
  const today = useToday();
  const detail = useTaskDetail();
  const { create } = useTaskActions();
  const parsed = useParsed(query);

  const go = useCallback(
    (href: string) => () => {
      router.push(href);
      onClose();
    },
    [router, onClose],
  );

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const add: Item[] = parsed.title
      ? [
          {
            id: 'add',
            icon: Plus,
            label: `Add “${parsed.title}”`,
            hint: 'New task',
            run: async () => {
              await create(parsed);
              onClose();
            },
          },
        ]
      : [];
    if (mode === 'add') return add;

    const places: Item[] = [...PLAN_NAV, ...WELLBEING_NAV, REVIEW_NAV, SETTINGS_NAV].map((item) => ({
      id: item.href,
      icon: item.icon,
      label: item.label,
      hint: 'Go to',
      run: go(item.href),
    }));
    const projectItems: Item[] = (projects ?? []).map((project) => ({
      id: `project-${project.id}`,
      icon: Hash,
      label: project.name,
      hint: 'Project',
      dot: `var(--${project.color})`,
      run: go(`/projects/${project.id}`),
    }));
    const actions: Item[] = [
      { id: 'focus', icon: Timer, label: 'Start a focus session', hint: 'Action', run: go('/focus?start=1') },
      { id: 'plan', icon: Sparkles, label: 'Plan my day', hint: 'Action', run: go('/?plan=1') },
      {
        id: 'theme',
        icon: Moon,
        label: 'Switch light / dark',
        hint: 'Action',
        run: () => {
          applyTheme(resolveTheme(readTheme()) === 'dark' ? 'light' : 'dark');
          onClose();
        },
      },
    ];
    const matches = (item: Item) => !q || item.label.toLowerCase().includes(q);
    const found: Item[] = searchTasks(tasks ?? [], q, 6).map((task) => ({
      id: `task-${task.id}`,
      icon: Search,
      label: task.title,
      hint: task.completedAt ? 'Done' : task.dueDate ? formatDay(task.dueDate, today) : 'Task',
      run: () => {
        onClose();
        detail.open(task.id);
      },
    }));
    const navigation = [...places, ...projectItems, ...actions].filter(matches);
    // Search mode prefers what already exists; "Add" leads only when nothing matches.
    return navigation.length || found.length ? [...found, ...navigation, ...add] : add;
  }, [query, parsed, mode, projects, tasks, today, create, go, onClose, detail]);

  const safeActive = Math.min(active, Math.max(0, items.length - 1));

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((safeActive + step + items.length) % Math.max(1, items.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      void items[safeActive]?.run();
    }
  }

  return (
    <div className={styles.palette}>
      <div className={styles.inputRow}>
        {mode === 'add' ? <Plus aria-hidden="true" /> : <Search aria-hidden="true" />}
        <input
          data-autofocus
          className={styles.input}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={mode === 'add' ? 'Add a task — “Pay rent monthly #home”' : 'Search, jump to, or add a task…'}
          aria-label={mode === 'add' ? 'New task' : 'Command'}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={items[safeActive] ? `palette-${items[safeActive].id}` : undefined}
        />
        <span className="kbd">Esc</span>
      </div>
      {parsed.title && (mode === 'add' || items[safeActive]?.id === 'add') && (
        <div className={styles.preview}>
          <ParsedPreview parsed={parsed} />
        </div>
      )}
      <ul id="palette-list" role="listbox" className={styles.list}>
        {items.map((item, index) => (
          <li
            key={item.id}
            id={`palette-${item.id}`}
            role="option"
            aria-selected={index === safeActive}
            className={styles.item}
            onMouseMove={() => index !== safeActive && setActive(index)}
            onClick={() => void item.run()}
          >
            {item.dot ? (
              <span className="dot" style={{ '--dot': item.dot, margin: '0 4px' } as React.CSSProperties} />
            ) : (
              <item.icon aria-hidden="true" />
            )}
            <span className={styles.label}>{item.label}</span>
            {item.hint && <span className={styles.hint}>{item.hint}</span>}
            {index === safeActive && <CornerDownLeft className={styles.enter} aria-hidden="true" />}
          </li>
        ))}
        {items.length === 0 && (
          <li className={styles.empty}>{mode === 'add' ? 'Type a task and press Enter.' : 'Nothing found.'}</li>
        )}
      </ul>
      <footer className={styles.footer}>
        <span>
          <span className="kbd">↑</span> <span className="kbd">↓</span> to move
        </span>
        <span>
          <span className="kbd">Enter</span> to choose
        </span>
        <span className={styles.tip}>
          Tip: <strong>tomorrow 9am</strong>, <strong>#project</strong>, <strong>!1</strong>,{' '}
          <strong>every monday</strong>
        </span>
      </footer>
    </div>
  );
}
