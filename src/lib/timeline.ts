import { useEffect, useState } from 'react';
import { minutesOfDay, nowTime } from './dates';

/** Minutes a timed task fills when it has no estimate. */
export const DEFAULT_BLOCK_MINUTES = 30;
/** The shortest a block is drawn, so short tasks stay tappable. */
export const MIN_BLOCK_MINUTES = 18;

/** Rounds minutes to the nearest step (15 minutes by default) and keeps them inside the day. */
export function snapMinutes(minutes: number, step = 15, max = 24 * 60 - step): number {
  return Math.min(Math.max(Math.round(minutes / step) * step, 0), max);
}

/**
 * Gives each timed item a lane so overlapping ones sit side by side. Items must be sorted by start time; a group is a
 * run of items that overlap one another, and every item in a group shares the group's lane count.
 */
export function layoutLanes(items: { start: number; minutes: number }[]): { lane: number; of: number }[] {
  const result: { lane: number; of: number }[] = [];
  let group: number[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const close = () => {
    for (const index of group) result[index]!.of = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  items.forEach((item, index) => {
    const end = item.start + Math.max(item.minutes, MIN_BLOCK_MINUTES);
    if (item.start >= groupEnd) close();
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= item.start);
    if (lane === -1) lane = laneEnds.push(end) - 1;
    else laneEnds[lane] = end;
    result[index] = { lane, of: 1 };
    group.push(index);
    groupEnd = Math.max(groupEnd, end);
  });
  close();
  return result;
}

/** The current minute of the day, updated every minute (null until mounted, so server and client markup agree). */
export function useNowMinutes(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(minutesOfDay(nowTime()));
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  return now;
}
