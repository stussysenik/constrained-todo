import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TaskRepository } from '@do/data';
import {
  activeTasks,
  capacityOf,
  summarize,
  type Capacity,
  type Insights,
  type Resolution,
  type Task,
} from '@do/domain';
import type { Undoable } from '@do/state';

export interface TaskListState {
  readonly tasks: readonly Task[];
  readonly capacity: Capacity;
  readonly insights: Insights;
  readonly loaded: boolean;
  readonly error: string | null;
  readonly refresh: () => Promise<void>;
  readonly addTask: (title: string) => Promise<Task>;
  /**
   * Writes the outcome without re-reading the list. The row stays mounted long
   * enough to animate out and report back, which is what raises the undo bar.
   */
  readonly commitResolution: (task: Task, resolution: Resolution) => Promise<void>;
  readonly restoreTask: (item: Undoable) => Promise<void>;
}

/**
 * One read model for the whole app. It is intentionally *not* an optimistic
 * cache: local reads are sub-millisecond, and the gesture machine already gives
 * the row its 60fps feedback. A second cache would only create a second truth.
 */
export function useTaskList(repo: TaskRepository): TaskListState {
  const [all, setAll] = useState<readonly Task[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const tasks = await repo.listAll();
      setAll(tasks);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read your tasks.');
    } finally {
      setLoaded(true);
    }
  }, [repo]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addTask = useCallback(
    async (title: string) => {
      const task = await repo.add(title);
      await refresh();
      return task;
    },
    [repo, refresh],
  );

  const commitResolution = useCallback(
    async (task: Task, resolution: Resolution) => {
      await repo.resolve(task.id, resolution);
    },
    [repo],
  );

  const restoreTask = useCallback(
    async (item: Undoable) => {
      await repo.restore(item.task, item.index);
      await refresh();
    },
    [repo, refresh],
  );

  const tasks = useMemo(() => activeTasks(all), [all]);
  const capacity = useMemo(() => capacityOf(tasks), [tasks]);
  const insights = useMemo(() => summarize(all, Date.now()), [all]);

  return { tasks, capacity, insights, loaded, error, refresh, addTask, commitResolution, restoreTask };
}
