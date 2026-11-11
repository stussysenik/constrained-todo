import { MAX_ACTIVE_TASKS, normalizeTitle, type Resolution, type Task } from '@do/domain';
import {
  CapacityError,
  compareTasks,
  defaultCreateId,
  type RepositoryOptions,
  type TaskRepository,
} from './types';

/**
 * A complete adapter in ~100 lines. It exists because the web build has no
 * SQLite: the browser adapter persists this store as a JSON snapshot. Keeping
 * one reference implementation also makes the port's semantics reviewable.
 */
export function createMemoryTaskRepository(options: RepositoryOptions = {}): TaskRepository {
  const maxActive = options.maxActive ?? MAX_ACTIVE_TASKS;
  const now = options.now ?? Date.now;
  const createId = options.createId ?? defaultCreateId;
  let tasks: Task[] = [];

  const activeCount = () => tasks.filter((task) => task.status === 'active').length;
  const activeSorted = () => tasks.filter((task) => task.status === 'active').sort(compareTasks);

  return {
    async listActive() {
      return activeSorted();
    },
    async listResolved(limit = 200) {
      return tasks
        .filter((task) => task.status !== 'active')
        .sort((a, b) => (b.resolvedAt ?? 0) - (a.resolvedAt ?? 0))
        .slice(0, limit);
    },
    async listAll() {
      return [...tasks].sort((a, b) => a.createdAt - b.createdAt);
    },
    async countActive() {
      return activeCount();
    },
    async add(title: string) {
      if (activeCount() >= maxActive) throw new CapacityError(maxActive);
      const active = activeSorted();
      const last = active.at(-1);
      const timestamp = now();
      const task: Task = {
        id: createId(),
        title: normalizeTitle(title),
        status: 'active',
        createdAt: timestamp,
        resolvedAt: null,
        position: last ? last.position + 1 : 0,
      };
      tasks = [...tasks, task];
      return task;
    },
    async resolve(id: string, resolution: Resolution) {
      const timestamp = now();
      tasks = tasks.map((task) =>
        task.id === id && task.status === 'active'
          ? { ...task, status: resolution, resolvedAt: timestamp }
          : task,
      );
    },
    async restore(task: Task, index?: number) {
      const others = tasks.filter((entry) => entry.id !== task.id);
      const otherActive = others.filter((entry) => entry.status === 'active').sort(compareTasks);
      if (otherActive.length >= maxActive) throw new CapacityError(maxActive);
      const safeIndex = Math.min(Math.max(index ?? otherActive.length, 0), otherActive.length);
      const reordered: Task[] = otherActive.map((entry, position) => ({
        ...entry,
        position: position >= safeIndex ? position + 1 : position,
      }));
      const restored: Task = { ...task, status: 'active', resolvedAt: null, position: safeIndex };
      const resolved = others.filter((entry) => entry.status !== 'active');
      tasks = [...reordered, restored, ...resolved];
    },
    async replaceAll(next: readonly Task[]) {
      if (next.filter((task) => task.status === 'active').length > maxActive) {
        throw new CapacityError(maxActive);
      }
      tasks = next.map((task) => ({ ...task }));
    },
  };
}
