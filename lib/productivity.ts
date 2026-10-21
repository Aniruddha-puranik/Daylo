export type Task = { id: string; title: string; done: boolean; priority: 'High' | 'Medium' | 'Low'; due: string; list: string };
export type Note = { id: string; title: string; body: string; tag: string; date: string; pinned: boolean };
export type Goal = { id: string; title: string; detail: string; progress: number; date: string; priority?: 'High' | 'Medium' | 'Low' };

export function filterTasks(tasks: Task[], query: string) {
  const q = query.trim().toLocaleLowerCase();
  return q ? tasks.filter(task => `${task.title} ${task.list} ${task.priority}`.toLocaleLowerCase().includes(q)) : tasks;
}
export function filterNotes(notes: Note[], query: string) {
  const q = query.trim().toLocaleLowerCase();
  return q ? notes.filter(note => `${note.title} ${note.body} ${note.tag}`.toLocaleLowerCase().includes(q)) : notes;
}
export function toggleTask(tasks: Task[], id: string): Task[] {
  return tasks.map(task => task.id === id ? { ...task, done: !task.done } : task);
}
export function deleteTask(tasks: Task[], id: string): Task[] { return tasks.filter(task => task.id !== id); }
export function upsertNote(notes: Note[], note: Note): Note[] {
  return notes.some(item => item.id === note.id) ? notes.map(item => item.id === note.id ? note : item) : [note, ...notes];
}
export function deleteNote(notes: Note[], id: string): Note[] { return notes.filter(note => note.id !== id); }
export function addGoalProgress(goals: Goal[], id: string, amount = 5): Goal[] {
  return goals.map(goal => goal.id === id ? { ...goal, progress: Math.min(100, Math.max(0, goal.progress + amount)) } : goal);
}
export function toggleHabit(habits: string[], name: string): string[] {
  return habits.includes(name) ? habits.filter(habit => habit !== name) : [...habits, name];
}
export function dashboardStats(tasks: Task[], goals: Goal[]) {
  const complete = tasks.filter(task => task.done).length;
  return { complete, total: tasks.length, percent: tasks.length ? Math.round(complete / tasks.length * 100) : 0,
    highPriority: tasks.filter(task => task.priority === 'High' && !task.done).length,
    goalProgress: goals.length ? Math.round(goals.reduce((sum, goal) => sum + goal.progress, 0) / goals.length) : 0 };
}
export function secondsRemaining(start: number | null, minutes: number, now: number, pausedRemaining?: number | null): number {
  const duration = pausedRemaining ?? minutes * 60;
  return start ? Math.max(0, duration - Math.floor((now - start) / 1000)) : duration;
}

/** Plays a gentle, synthesized dual-tone bell chime using Web Audio API when a focus session completes. */
export function playFocusChime(): void {
  try {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;
    [880, 1108.73].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.18, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 1.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 1.25);
    });
  } catch {
    // Graceful no-op if audio context is unavailable
  }
}

/** Exports all daylo_* localStorage keys into a clean JSON string for local user backup. */
export function exportWorkspaceData(): string {
  if (typeof window === 'undefined') return '{}';
  const data: Record<string, unknown> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('daylo_')) {
        try {
          data[key] = JSON.parse(localStorage.getItem(key) || 'null');
        } catch {
          data[key] = localStorage.getItem(key);
        }
      }
    }
  } catch {
    // Return whatever data could be inspected
  }
  return JSON.stringify(data, null, 2);
}

/** Imports and validates an exported workspace JSON backup string into localStorage. */
export function importWorkspaceData(jsonString: string): { success: boolean; count: number; error?: string } {
  if (typeof window === 'undefined') return { success: false, count: 0, error: 'Browser environment required.' };
  try {
    const parsed = JSON.parse(jsonString);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { success: false, count: 0, error: 'Backup file must be a valid JSON object.' };
    }
    let count = 0;
    for (const [key, value] of Object.entries(parsed)) {
      if (key.startsWith('daylo_')) {
        localStorage.setItem(key, JSON.stringify(value));
        count += 1;
      }
    }
    return { success: count > 0, count, error: count === 0 ? 'No Daylo settings or data found in file.' : undefined };
  } catch (err) {
    return { success: false, count: 0, error: err instanceof Error ? err.message : 'Invalid JSON file.' };
  }
}
