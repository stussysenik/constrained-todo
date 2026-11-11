import type { Resolution, Task } from '@do/domain';
import { parseTaskList } from './export';
import { createMemoryTaskRepository } from './memory';
import { StorageError, type RepositoryOptions, type TaskRepository } from './types';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface PersistentRepositoryOptions extends RepositoryOptions {
  readonly storage: KeyValueStorage;
  readonly key?: string;
}

interface Snapshot {
  readonly version: 1;
  readonly tasks: readonly Task[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The browser adapter: SQLite does not exist on web, so the same reference
 * store is snapshotted into key-value storage after every mutation. Writes are
 * serialised through a queue so two fast taps cannot persist an older snapshot
 * over a newer one.
 */
export async function openPersistentTaskRepository(
  options: PersistentRepositoryOptions,
): Promise<TaskRepository> {
  const { storage, key = 'do.tasks.v1' } = options;
  const core = createMemoryTaskRepository(options);

  const raw = await storage.getItem(key);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isRecord(parsed) && parsed.version === 1) {
        await core.replaceAll(parseTaskList(parsed.tasks));
      }
    } catch {
      // A corrupt snapshot must not brick the app; start clean and overwrite it.
      await storage.removeItem(key);
    }
  }

  let queue: Promise<void> = Promise.resolve();
  const persist = (): Promise<void> => {
    queue = queue.then(async () => {
      try {
        await storage.setItem(key, JSON.stringify({ version: 1, tasks: await core.listAll() } satisfies Snapshot));
      } catch (cause) {
        throw new StorageError('could not save to device storage.', { cause });
      }
    });
    return queue;
  };

  const wrap = <A extends unknown[], R>(fn: (...args: A) => Promise<R>) => {
    return async (...args: A): Promise<R> => {
      const result = await fn(...args);
      await persist();
      return result;
    };
  };

  return {
    listActive: () => core.listActive(),
    listResolved: (limit?: number) => core.listResolved(limit),
    listAll: () => core.listAll(),
    countActive: () => core.countActive(),
    add: wrap((title: string) => core.add(title)),
    resolve: wrap((id: string, resolution: Resolution) => core.resolve(id, resolution)),
    restore: wrap((task: Task, index?: number) => core.restore(task, index)),
    replaceAll: wrap((tasks: readonly Task[]) => core.replaceAll(tasks)),
  };
}
