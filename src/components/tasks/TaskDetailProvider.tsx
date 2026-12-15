'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import { TaskDetail } from './TaskDetail';

type TaskDetailApi = { open: (taskId: string) => void };

const TaskDetailContext = createContext<TaskDetailApi | null>(null);

export function TaskDetailProvider({ children }: { children: React.ReactNode }) {
  const [taskId, setTaskId] = useState<string | null>(null);
  const api = useMemo(() => ({ open: setTaskId }), []);
  return (
    <TaskDetailContext.Provider value={api}>
      {children}
      <TaskDetail taskId={taskId} onClose={() => setTaskId(null)} />
    </TaskDetailContext.Provider>
  );
}

export function useTaskDetail(): TaskDetailApi {
  const api = useContext(TaskDetailContext);
  if (!api) throw new Error('useTaskDetail must be used inside <TaskDetailProvider>');
  return api;
}
