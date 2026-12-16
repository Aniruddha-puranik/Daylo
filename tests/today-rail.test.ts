import { layoutLanes } from '@/features/today/TodayRail';

describe('timeline lanes', () => {
  it('keeps separate tasks full width', () => {
    expect(
      layoutLanes([
        { start: 540, minutes: 30 },
        { start: 600, minutes: 60 },
      ]),
    ).toEqual([
      { lane: 0, of: 1 },
      { lane: 0, of: 1 },
    ]);
  });

  it('puts overlapping tasks side by side and reuses a lane once it frees up', () => {
    expect(
      layoutLanes([
        { start: 960, minutes: 60 },
        { start: 960, minutes: 45 },
        { start: 1010, minutes: 30 },
        { start: 1200, minutes: 30 },
      ]),
    ).toEqual([
      { lane: 0, of: 2 },
      { lane: 1, of: 2 },
      { lane: 1, of: 2 },
      { lane: 0, of: 1 },
    ]);
  });
});
