import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SOUNDSCAPES } from '@/lib/ambient';
import soundFiles from '@/lib/sound-files.json';

const file = (path: string) => join(process.cwd(), 'public', path);

describe('sound files', () => {
  it('has a loop file for every soundscape in the pickers', () => {
    const ambient = soundFiles.ambient as Record<string, { file: string; loop: number }>;
    expect(Object.keys(ambient).sort()).toEqual(SOUNDSCAPES.map((item) => item.id).sort());
    for (const { file: path, loop } of Object.values(ambient)) {
      expect(existsSync(file(path)), path).toBe(true);
      expect(statSync(file(path)).size).toBeGreaterThan(100_000);
      expect(loop).toBeGreaterThan(soundFiles.tail);
    }
  });

  it('has every short sound the app plays', () => {
    for (const name of ['chime', 'tick', 'notify', 'bowl', 'breath-in', 'breath-out'] as const) {
      expect(existsSync(file(soundFiles.ui[name])), name).toBe(true);
    }
  });
});
