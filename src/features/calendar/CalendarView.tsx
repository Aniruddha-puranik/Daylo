'use client';

import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTaskDetail } from '@/components/tasks/TaskDetailProvider';
import { useTaskActions } from '@/components/tasks/useTaskActions';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import {
  addDays,
  formatDay,
  formatTime,
  minutesOfDay,
  MONTH_SHORT,
  partsOf,
  timeFromMinutes,
  WEEKDAY_SHORT,
  weekDays,
  weekdayOf,
  type ISODate,
} from '@/lib/dates';
import { useSettings, useTasks, useToday } from '@/lib/db/hooks';
import type { Task } from '@/lib/db/schema';
import { updateTask } from '@/lib/db/tasks';
import { parseQuickAdd } from '@/lib/quick-add';
import { DEFAULT_BLOCK_MINUTES, layoutLanes, MIN_BLOCK_MINUTES, snapMinutes, useNowMinutes } from '@/lib/timeline';
import styles from './CalendarView.module.css';

/** Pixels per minute: 48px an hour. */
const PX = 0.8;
const DAY_MINUTES = 24 * 60;
const PHONE_QUERY = '(max-width: 860px)';
/** On touch, a press this long picks a task up; a quicker swipe scrolls as usual. */
const HOLD_MS = 320;
const ALL_DAY_SHOWN = 3;

type Mode = 'day' | 'week';
type Target = { kind: 'slot'; date: ISODate; minutes: number } | { kind: 'allday'; date: ISODate } | { kind: 'tray' };
type Drag = {
  task: Task;
  mode: 'move' | 'resize';
  /** For moves: where in the block (in minutes from its top) it was picked up. */
  grab: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  started: boolean;
  target: Target | null;
  /** For resizes: the new length. */
  minutes: number;
};

const isOpen = (task: Task) => task.deletedAt === null && task.completedAt === null;
const lengthOf = (task: Task) => task.estimate ?? DEFAULT_BLOCK_MINUTES;

function rangeLabel(days: ISODate[]): string {
  const first = partsOf(days[0]!);
  const last = partsOf(days.at(-1)!);
  if (days.length === 1) return `${MONTH_SHORT[first.month]} ${first.day}, ${first.year}`;
  return first.month === last.month
    ? `${MONTH_SHORT[first.month]} ${first.day} – ${last.day}, ${last.year}`
    : `${MONTH_SHORT[first.month]} ${first.day} – ${MONTH_SHORT[last.month]} ${last.day}, ${last.year}`;
}

/** Day and week calendar. Drag tasks to schedule, move or unschedule them; drag a block's lower edge to resize it. */
export function CalendarView() {
  const tasks = useTasks();
  const today = useToday();
  const settings = useSettings();
  const detail = useTaskDetail();
  const toast = useToast();
  const { create } = useTaskActions();
  const now = useNowMinutes();

  const [mode, setMode] = useState<Mode | null>(null);
  const [anchor, setAnchor] = useState<ISODate | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [compose, setCompose] = useState<{ date: ISODate; minutes: number } | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const holdTimer = useRef<number | null>(null);
  const justDragged = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);

  // Phones start on the day view; everything else on the week.
  const view: Mode = mode ?? 'week';
  useEffect(() => {
    if (mode === null) {
      const timer = window.setTimeout(() => setMode(window.matchMedia(PHONE_QUERY).matches ? 'day' : 'week'), 0);
      return () => window.clearTimeout(timer);
    }
  }, [mode]);

  const focus = anchor ?? today;
  const days = useMemo(
    () => (view === 'day' ? [focus] : weekDays(focus, settings.weekStartsOn)),
    [view, focus, settings.weekStartsOn],
  );

  // Open the grid at the start of the working day, or an hour before now if that is later.
  useEffect(() => {
    const element = scroller.current;
    if (!element || now === null || element.dataset.scrolled) return;
    element.dataset.scrolled = '1';
    element.scrollTop = Math.max(7 * 60, now - 60) * PX - 8;
  }, [now]);

  const byDay = useMemo(() => {
    const map = new Map<ISODate, { timed: Task[]; allDay: Task[] }>();
    for (const day of days) map.set(day, { timed: [], allDay: [] });
    for (const task of tasks ?? []) {
      if (task.deletedAt !== null || !task.dueDate) continue;
      const slot = map.get(task.dueDate);
      if (!slot) continue;
      (task.dueTime ? slot.timed : slot.allDay).push(task);
    }
    for (const slot of map.values()) {
      slot.timed.sort((a, b) => minutesOfDay(a.dueTime!) - minutesOfDay(b.dueTime!) || lengthOf(b) - lengthOf(a));
      slot.allDay.sort((a, b) => Number(!isOpen(a)) - Number(!isOpen(b)) || a.priority - b.priority);
    }
    return map;
  }, [tasks, days]);

  const tray = useMemo(() => {
    const open = (tasks ?? []).filter(isOpen);
    return {
      overdue: open.filter((task) => task.dueDate !== null && task.dueDate < today),
      unscheduled: open.filter((task) => task.dueDate === null),
    };
  }, [tasks, today]);

  // While dragging with a finger, stop the page from scrolling under it.
  useEffect(() => {
    const block = (event: TouchEvent) => {
      if (dragRef.current?.started) event.preventDefault();
    };
    document.addEventListener('touchmove', block, { passive: false });
    return () => document.removeEventListener('touchmove', block);
  }, []);

  function setDragState(next: Drag | null) {
    dragRef.current = next;
    setDrag(next);
  }

  function targetAt(x: number, y: number, current: Drag): Target | null {
    const hit = document.elementFromPoint(x, y);
    if (!hit) return null;
    if (hit.closest('[data-cal-tray]')) return { kind: 'tray' };
    const allDay = hit.closest<HTMLElement>('[data-cal-allday]');
    if (allDay) return { kind: 'allday', date: allDay.dataset.calAllday! };
    const column = hit.closest<HTMLElement>('[data-cal-day]');
    if (!column) return null;
    const top = column.getBoundingClientRect().top;
    return { kind: 'slot', date: column.dataset.calDay!, minutes: snapMinutes((y - top) / PX - current.grab) };
  }

  function resizeAt(y: number, current: Drag): number {
    const column = document.querySelector<HTMLElement>(`[data-cal-day="${current.task.dueDate}"]`);
    if (!column || !current.task.dueTime) return lengthOf(current.task);
    const start = minutesOfDay(current.task.dueTime);
    const end = snapMinutes((y - column.getBoundingClientRect().top) / PX, 15, DAY_MINUTES);
    return Math.max(15, end - start);
  }

  function pickUp(event: React.PointerEvent, task: Task, mode: Drag['mode'], grab = 0) {
    if (event.button !== 0 || !isOpen(task)) return;
    event.stopPropagation();
    // A leftover text selection would start the browser's own drag and cancel ours.
    window.getSelection()?.removeAllRanges();
    event.currentTarget.setPointerCapture(event.pointerId);
    const next: Drag = {
      task,
      mode,
      grab,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      started: false,
      target: null,
      minutes: lengthOf(task),
    };
    dragRef.current = next;
    if (event.pointerType === 'touch') {
      holdTimer.current = window.setTimeout(() => {
        if (dragRef.current !== next) return;
        navigator.vibrate?.(8);
        setDragState({ ...next, started: true });
      }, HOLD_MS);
    }
  }

  function move(event: React.PointerEvent) {
    const current = dragRef.current;
    if (!current) return;
    const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
    if (!current.started) {
      if (event.pointerType === 'touch') {
        // Moved before the hold finished: this is a scroll, not a drag.
        if (distance > 8) drop(false);
        return;
      }
      if (distance < 5) return;
    }
    const next: Drag = { ...current, started: true, x: event.clientX, y: event.clientY };
    if (current.mode === 'resize') next.minutes = resizeAt(event.clientY, current);
    else next.target = targetAt(event.clientX, event.clientY, current);
    // Scroll the grid when dragging near its top or bottom edge.
    const element = scroller.current;
    if (element && current.mode === 'move') {
      const box = element.getBoundingClientRect();
      if (event.clientY < box.top + 36) element.scrollTop -= 14;
      else if (event.clientY > box.bottom - 36) element.scrollTop += 14;
    }
    setDragState(next);
  }

  function drop(commit = true) {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    const current = dragRef.current;
    setDragState(null);
    if (!current?.started) return;
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 0);
    if (!commit) return;

    const { task } = current;
    const before = { dueDate: task.dueDate, dueTime: task.dueTime, estimate: task.estimate };
    const undo = { label: 'Undo', run: () => void updateTask(task.id, before) };
    if (current.mode === 'resize') {
      if (current.minutes === lengthOf(task)) return;
      void updateTask(task.id, { estimate: current.minutes });
      return;
    }
    const target = current.target;
    if (!target) return;
    if (target.kind === 'tray') {
      if (task.dueDate === null) return;
      void updateTask(task.id, { dueDate: null, dueTime: null });
      toast.show(`“${task.title}” moved to Inbox`, undo);
    } else if (target.kind === 'allday') {
      if (task.dueDate === target.date && task.dueTime === null) return;
      void updateTask(task.id, { dueDate: target.date, dueTime: null });
      toast.show(`Moved to ${formatDay(target.date, today)}`, undo);
    } else {
      const time = timeFromMinutes(target.minutes);
      if (task.dueDate === target.date && task.dueTime === time) return;
      void updateTask(task.id, { dueDate: target.date, dueTime: time });
      toast.show(`Moved to ${formatDay(target.date, today)}, ${formatTime(time, settings.hour12)}`, undo);
    }
  }

  const dragProps = (task: Task, mode: Drag['mode'] = 'move', grab?: (event: React.PointerEvent) => number) => ({
    onPointerDown: (event: React.PointerEvent) => pickUp(event, task, mode, grab?.(event) ?? 0),
    onPointerMove: move,
    onPointerUp: () => drop(true),
    onPointerCancel: () => drop(false),
    onLostPointerCapture: () => dragRef.current?.started && drop(true),
  });

  const openTask = (task: Task) => {
    if (!justDragged.current) detail.open(task.id);
  };

  function step(direction: 1 | -1) {
    setCompose(null);
    setAnchor(addDays(focus, direction * (view === 'day' ? 1 : 7)));
  }

  const columns = `var(--gutter) repeat(${days.length}, minmax(0, 1fr))`;
  const dragging = drag?.started ? drag : null;
  const trayCount = tray.overdue.length + tray.unscheduled.length;

  return (
    <div className={styles.page} data-wide data-dragging={dragging ? dragging.mode : undefined}>
      <PageHeader
        eyebrow="Plan"
        title="Calendar"
        actions={
          <div className={styles.controls}>
            <div className={styles.modes} role="group" aria-label="View">
              {(['day', 'week'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className="chip"
                  aria-pressed={view === option}
                  onClick={() => {
                    setCompose(null);
                    setMode(option);
                  }}
                >
                  {option === 'day' ? 'Day' : 'Week'}
                </button>
              ))}
            </div>
            <div className={styles.nav}>
              <button type="button" className="btn btn-icon" onClick={() => step(-1)} aria-label="Previous">
                <ChevronLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setCompose(null);
                  setAnchor(null);
                }}
              >
                Today
              </button>
              <button type="button" className="btn btn-icon" onClick={() => step(1)} aria-label="Next">
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          </div>
        }
      >
        {rangeLabel(days)}. Drag a task onto a time to schedule it (on touch, press and hold first), or tap an empty
        slot to add one.
      </PageHeader>

      <section
        className={`card ${styles.tray}`}
        data-cal-tray=""
        data-over={dragging?.target?.kind === 'tray' || undefined}
        aria-label="To schedule"
      >
        <div className={styles.trayHead}>
          <Inbox aria-hidden="true" />
          <span className="eyebrow">To schedule</span>
          <span className="eyebrow tabular">{trayCount}</span>
          <span className={`hint ${styles.trayHint}`}>
            {dragging ? 'Drop here to unschedule' : 'Inbox and overdue tasks'}
          </span>
        </div>
        {trayCount === 0 ? (
          <p className="hint">Nothing waiting. Tasks without a date land here.</p>
        ) : (
          <ul className={styles.trayList}>
            {[...tray.overdue, ...tray.unscheduled].map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  className={styles.trayChip}
                  data-overdue={(task.dueDate !== null && task.dueDate < today) || undefined}
                  data-lifted={dragging?.task.id === task.id || undefined}
                  onClick={() => openTask(task)}
                  {...dragProps(task)}
                >
                  {task.title}
                  {task.estimate && <span className="tabular">{task.estimate}m</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={`card ${styles.calendar}`} style={{ '--columns': columns } as React.CSSProperties}>
        <div className={styles.head}>
          <span />
          {days.map((day) => (
            <div key={day} className={styles.dayHead} data-today={day === today || undefined}>
              <span className={styles.weekday}>{WEEKDAY_SHORT[weekdayOf(day)]}</span>
              <span className={`tabular ${styles.dayNumber}`}>{partsOf(day).day}</span>
            </div>
          ))}
          <span className={styles.allDayLabel}>All day</span>
          {days.map((day) => {
            const allDay = byDay.get(day)?.allDay ?? [];
            const over = dragging?.target?.kind === 'allday' && dragging.target.date === day;
            return (
              <div key={day} className={styles.allDay} data-cal-allday={day} data-over={over || undefined}>
                {allDay.slice(0, ALL_DAY_SHOWN).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    className={styles.allDayChip}
                    data-done={!isOpen(task) || undefined}
                    data-lifted={dragging?.task.id === task.id || undefined}
                    onClick={() => openTask(task)}
                    {...dragProps(task)}
                  >
                    {task.title}
                  </button>
                ))}
                {allDay.length > ALL_DAY_SHOWN && (
                  <button
                    type="button"
                    className={styles.allDayMore}
                    onClick={() => {
                      setAnchor(day);
                      setMode('day');
                    }}
                  >
                    +{allDay.length - ALL_DAY_SHOWN} more
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div ref={scroller} className={styles.scroller}>
          <div className={styles.grid} style={{ height: DAY_MINUTES * PX }}>
            <div className={styles.gutter} aria-hidden="true">
              {Array.from({ length: 23 }, (_, index) => (
                <span key={index} style={{ top: (index + 1) * 60 * PX }}>
                  {formatTime(`${String(index + 1).padStart(2, '0')}:00`, settings.hour12)}
                </span>
              ))}
            </div>
            {days.map((day) => {
              const timed = byDay.get(day)?.timed ?? [];
              const items = timed.map((task) => ({ start: minutesOfDay(task.dueTime!), minutes: lengthOf(task) }));
              const lanes = layoutLanes(items);
              const preview =
                dragging?.mode === 'move' && dragging.target?.kind === 'slot' && dragging.target.date === day
                  ? dragging.target.minutes
                  : null;
              return (
                <div
                  key={day}
                  className={styles.column}
                  data-cal-day={day}
                  data-today={day === today || undefined}
                  onClick={(event) => {
                    if (event.target !== event.currentTarget || justDragged.current) return;
                    const top = event.currentTarget.getBoundingClientRect().top;
                    setCompose({ date: day, minutes: snapMinutes((event.clientY - top) / PX - 15, 30) });
                  }}
                >
                  {timed.map((task, index) => {
                    const { start, minutes } = items[index]!;
                    const lane = lanes[index]!;
                    const resizing = dragging?.mode === 'resize' && dragging.task.id === task.id;
                    const shown = resizing ? dragging.minutes : minutes;
                    return (
                      <button
                        key={task.id}
                        type="button"
                        className={styles.block}
                        data-done={!isOpen(task) || undefined}
                        data-short={shown < 45 || undefined}
                        data-lifted={(dragging?.mode === 'move' && dragging.task.id === task.id) || undefined}
                        style={
                          {
                            top: start * PX,
                            height: Math.max(shown, MIN_BLOCK_MINUTES) * PX,
                            left: `calc(2px + (100% - 4px) * ${lane.lane / lane.of})`,
                            width: `calc((100% - 4px) / ${lane.of} - 2px)`,
                          } as React.CSSProperties
                        }
                        onClick={() => openTask(task)}
                        {...dragProps(task, 'move', (event) => {
                          const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
                          return (event.clientY - box.top) / PX;
                        })}
                      >
                        <span className={styles.blockTitle}>{task.title}</span>
                        <span className={`tabular ${styles.blockTime}`}>
                          {formatTime(task.dueTime!, settings.hour12)}
                          {resizing && ` · ${shown}m`}
                        </span>
                        {isOpen(task) && (
                          <span
                            className={styles.resize}
                            aria-hidden="true"
                            onClick={(event) => event.stopPropagation()}
                            {...dragProps(task, 'resize')}
                          />
                        )}
                      </button>
                    );
                  })}

                  {preview !== null && dragging && (
                    <div
                      className={styles.preview}
                      style={{ top: preview * PX, height: Math.max(lengthOf(dragging.task), MIN_BLOCK_MINUTES) * PX }}
                    >
                      {formatTime(timeFromMinutes(preview), settings.hour12)}
                    </div>
                  )}

                  {day === today && now !== null && <div className={styles.now} style={{ top: now * PX }} />}

                  {compose?.date === day && (
                    <QuickSlot
                      top={compose.minutes * PX}
                      label={`${formatDay(day, today)}, ${formatTime(timeFromMinutes(compose.minutes), settings.hour12)}`}
                      onCancel={() => setCompose(null)}
                      onSubmit={async (text) => {
                        const parsed = parseQuickAdd(text, { today, weekStartsOn: settings.weekStartsOn });
                        if (!parsed.title) return;
                        await create(
                          {
                            ...parsed,
                            dueDate: parsed.dueDate ?? day,
                            dueTime: parsed.dueTime ?? timeFromMinutes(compose.minutes),
                            estimate: parsed.estimate ?? DEFAULT_BLOCK_MINUTES,
                          },
                          { dueDate: day },
                        );
                        setCompose(null);
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {dragging?.mode === 'move' && (
        <div className={styles.ghost} style={{ left: dragging.x, top: dragging.y }} aria-hidden="true">
          {dragging.task.title}
        </div>
      )}
    </div>
  );
}

/** The small "new task at this time" box that opens when an empty slot is clicked. */
function QuickSlot({
  top,
  label,
  onSubmit,
  onCancel,
}: {
  top: number;
  label: string;
  onSubmit: (text: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [text, setText] = useState('');
  return (
    <form
      className={styles.quick}
      style={{ top }}
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit(text.trim());
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <span className={styles.quickLabel}>{label}</span>
      <input
        // The box opens from a click on purpose, so taking focus is expected.
        autoFocus
        className="input"
        value={text}
        maxLength={500}
        placeholder="New task"
        aria-label={`New task, ${label}`}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onCancel()}
        onBlur={() => !text.trim() && onCancel()}
      />
    </form>
  );
}
