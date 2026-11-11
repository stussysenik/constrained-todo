import { useCallback, useEffect, useMemo } from 'react';
import { useMachine } from '@xstate/react';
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
import { tasksMachine, type Undoable } from '@do/state';

export type TaskListStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'refreshing' | 'error';

export interface TaskListState {
  readonly tasks: readonly Task[];
  readonly capacity: Capacity;
  readonly insights: Insights;
  readonly status: TaskListStatus;
  readonly refreshing: boolean;
  readonly error: string | null;
  readonly refresh: () => void;
  readonly addTask: (title: string) => Promise<Task>;
  /**
   * Writes the outcome without re-reading the list. The row stays mounted long
   * enough to animate out and report back, which is what raises the undo bar.
   */
  readonly commitResolution: (task: Task, resolution: Resolution) => Promise<void>;
  readonly restoreTask: (item: Undoable) => Promise<void>;
}

/**
 * One read model for the whole app. The machine owns whether the list is
 * pending, empty, ready or stale; this hook only derives the five-slot view
 * from the last good rows. It is intentionally *not* an optimistic cache:
 * local reads are sub-millisecond, and the gesture machine already gives the
 * row its 60fps feedback. A second cache would only create a second truth.
 */
export function useTaskList(repo: TaskRepository): TaskListState {
  const [snapshot, send] = useMachine(tasksMachine, {
    input: { load: () => repo.listAll() },
  });

  useEffect(() => {
    send({ type: 'LOAD' });
  }, [send]);

  const refresh = useCallback(() => {
    send({ type: 'REFRESH' });
  }, [send]);

  const addTask = useCallback(
    async (title: string) => {
      const task = await repo.add(title);
      send({ type: 'REFRESH' });
      return task;
    },
    [repo, send],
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
      send({ type: 'REFRESH' });
    },
    [repo, send],
  );

  const all = snapshot.context.tasks;
  const tasks = useMemo(() => activeTasks(all), [all]);
  const capacity = useMemo(() => capacityOf(tasks), [tasks]);
  const insights = useMemo(() => summarize(all, Date.now()), [all]);

  return {
    tasks,
    capacity,
    insights,
    status: snapshot.value,
    refreshing: snapshot.value === 'refreshing',
    error: snapshot.context.error,
    refresh,
    addTask,
    commitResolution,
    restoreTask,
  };
}
