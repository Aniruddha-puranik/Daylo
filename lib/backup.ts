import { AI_CACHE_PREFIX, STORAGE_PREFIX, storedKeys } from './storage';

export type ImportResult = { success: boolean; count: number; error?: string };

/** Serialises every Daylo key in localStorage (except the disposable AI reply cache) to JSON. */
export function exportWorkspaceData(): string {
  if (typeof window === 'undefined') return '{}';

  const data: Record<string, unknown> = {};
  for (const key of storedKeys()) {
    if (key.startsWith(AI_CACHE_PREFIX)) continue;
    const raw = localStorage.getItem(key);
    try {
      data[key] = JSON.parse(raw ?? 'null');
    } catch {
      data[key] = raw;
    }
  }
  return JSON.stringify(data, null, 2);
}

/** Restores a backup produced by `exportWorkspaceData`. Keys outside the Daylo namespace are ignored. */
export function importWorkspaceData(json: string): ImportResult {
  if (typeof window === 'undefined') {
    return { success: false, count: 0, error: 'Browser environment required.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    return { success: false, count: 0, error: error instanceof Error ? error.message : 'Invalid JSON file.' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { success: false, count: 0, error: 'Backup file must be a valid JSON object.' };
  }

  let count = 0;
  for (const [key, value] of Object.entries(parsed)) {
    if (!key.startsWith(STORAGE_PREFIX)) continue;
    localStorage.setItem(key, JSON.stringify(value));
    count += 1;
  }
  return count
    ? { success: true, count }
    : { success: false, count: 0, error: 'No Daylo settings or data found in file.' };
}

export function downloadJson(filename: string, json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
