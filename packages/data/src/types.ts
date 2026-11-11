import type { Resolution, Task } from '@do/domain';

/**
 * The persistence port. Machines and screens depend on this interface, never
 * on SQLite: the native app, the web build and the tests all satisfy the same
 * contract (`repository.test.ts` runs it against every adapter).
 */
export interface TaskRepository {
  /** Active tasks in slot order. */
  listActive(): Promise<Task[]>;
  /** Resolved tasks, newest first. */
  listResolved(limit?: number): Promise<Task[]>;
  /** Every task, for export and integrity checks. */
  listAll(): Promise<Task[]>;
  /** Throws `CapacityError` when all slots are taken. */
  add(title: string): Promise<Task>;
  /** Idempotent: resolving an already-resolved task is a no-op. */
  resolve(id: string, resolution: Resolution): Promise<void>;
  /** Re-inserts a released task. Throws `CapacityError` when there is no room. */
  restore(task: Task, index?: number): Promise<void>;
  /** Replaces the entire dataset, used by import. */
  replaceAll(tasks: readonly Task[]): Promise<void>;
  countActive(): Promise<number>;
}

export class CapacityError extends Error {
  readonly code = 'capacity' as const;
  constructor(max: number) {
    super(`all ${max} slots are taken.`);
    this.name = 'CapacityError';
  }
}

export class StorageError extends Error {
  readonly code = 'storage' as const;
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'StorageError';
  }
}

export interface RepositoryOptions {
  /** Slot limit. Injected in tests; the app always uses the domain default. */
  readonly maxActive?: number;
  /** Clock, injected so tests can control resolution timestamps. */
  readonly now?: () => number;
  /** Id factory, injected so tests can assert exact rows. */
  readonly createId?: () => string;
}

export function defaultCreateId(): string {
  return `task_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Ascending order helper shared by adapters. */
export function compareTasks(a: Task, b: Task): number {
  return a.position - b.position || a.createdAt - b.createdAt || a.id.localeCompare(b.id);
}
