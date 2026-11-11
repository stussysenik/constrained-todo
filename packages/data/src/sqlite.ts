import { MAX_ACTIVE_TASKS, normalizeTitle, type Resolution, type Task, type TaskStatus } from '@do/domain';
import { migrate } from './migrations';
import {
  CapacityError,
  StorageError,
  defaultCreateId,
  type RepositoryOptions,
  type TaskRepository,
} from './types';

export type SqlValue = string | number | null;

export interface RunResult {
  readonly changes: number;
}

/**
 * The slice of `expo-sqlite`'s async API this package needs. Typing it locally
 * keeps the repository runnable against `node:sqlite` in tests and against a
 * future driver without importing a native module into the domain layer.
 */
export interface SqliteDriver {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: SqlValue[]): Promise<RunResult>;
  getAllAsync<T>(sql: string, ...params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, ...params: SqlValue[]): Promise<T | null>;
}

interface TaskRow {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly created_at: number;
  readonly resolved_at: number | null;
  readonly position: number;
}

const STATUSES: readonly TaskStatus[] = ['active', 'done', 'abandoned'];

function toTask(row: TaskRow): Task {
  if (!STATUSES.includes(row.status as TaskStatus)) {
    throw new StorageError(`Unknown task status "${row.status}"`);
  }
  return {
    id: row.id,
    title: row.title,
    status: row.status as TaskStatus,
    createdAt: Number(row.created_at),
    resolvedAt: row.resolved_at === null ? null : Number(row.resolved_at),
    position: Number(row.position),
  };
}

export interface SqliteRepositoryOptions extends RepositoryOptions {
  readonly db: SqliteDriver;
}

/**
 * The native adapter. Two invariants are enforced by SQL rather than by
 * application code, so a race between two taps cannot exceed the limit or
 * create duplicate slot numbers:
 *
 *  - the INSERT only fires while fewer than `maxActive` rows are active;
 *  - a partial unique index makes two active tasks sharing a position a
 *    database error.
 */
export async function openSqliteTaskRepository(options: SqliteRepositoryOptions): Promise<TaskRepository> {
  const { db } = options;
  const maxActive = options.maxActive ?? MAX_ACTIVE_TASKS;
  const now = options.now ?? Date.now;
  const createId = options.createId ?? defaultCreateId;

  await migrate(db);

  return {
    async listActive() {
      const rows = await db.getAllAsync<TaskRow>(
        `SELECT * FROM tasks WHERE status = 'active' ORDER BY position ASC, created_at ASC, id ASC`,
      );
      return rows.map(toTask);
    },
    async listResolved(limit = 200) {
      const rows = await db.getAllAsync<TaskRow>(
        `SELECT * FROM tasks WHERE status != 'active' ORDER BY resolved_at DESC LIMIT ?`,
        Math.max(1, Math.floor(limit)),
      );
      return rows.map(toTask);
    },
    async listAll() {
      const rows = await db.getAllAsync<TaskRow>('SELECT * FROM tasks ORDER BY created_at ASC, id ASC');
      return rows.map(toTask);
    },
    async countActive() {
      const row = await db.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM tasks WHERE status = 'active'`,
      );
      return Number(row?.count ?? 0);
    },
    async add(title: string) {
      const id = createId();
      const timestamp = now();
      const result = await db.runAsync(
        `INSERT INTO tasks (id, title, status, created_at, resolved_at, position, updated_at)
         SELECT ?, ?, 'active', ?, NULL,
                COALESCE((SELECT MAX(position) + 1 FROM tasks WHERE status = 'active'), 0),
                ?
         WHERE (SELECT COUNT(*) FROM tasks WHERE status = 'active') < ?`,
        id,
        normalizeTitle(title),
        timestamp,
        timestamp,
        maxActive,
      );
      if (Number(result.changes) === 0) throw new CapacityError(maxActive);
      const row = await db.getFirstAsync<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
      if (!row) throw new StorageError('Task was written but could not be read back.');
      return toTask(row);
    },
    async resolve(id: string, resolution: Resolution) {
      const timestamp = now();
      await db.runAsync(
        `UPDATE tasks SET status = ?, resolved_at = ?, updated_at = ? WHERE id = ? AND status = 'active'`,
        resolution,
        timestamp,
        timestamp,
        id,
      );
    },
    async restore(task: Task, index?: number) {
      const timestamp = now();
      const result = await db.runAsync(
        `UPDATE tasks
            SET status = 'active', resolved_at = NULL, updated_at = ?,
                position = ?
          WHERE id = ?
            AND (SELECT COUNT(*) FROM tasks WHERE status = 'active') < ?`,
        timestamp,
        Math.max(0, index ?? 0),
        task.id,
        maxActive,
      );
      if (Number(result.changes) === 0) {
        const row = await db.getFirstAsync<{ count: number }>(
          `SELECT COUNT(*) AS count FROM tasks WHERE status = 'active'`,
        );
        if (Number(row?.count ?? 0) >= maxActive) throw new CapacityError(maxActive);
      }
    },
    async replaceAll(tasks: readonly Task[]) {
      if (tasks.filter((task) => task.status === 'active').length > maxActive) {
        throw new CapacityError(maxActive);
      }
      await db.execAsync('BEGIN IMMEDIATE');
      try {
        await db.execAsync('DELETE FROM tasks');
        const timestamp = now();
        for (const [index, task] of tasks.entries()) {
          await db.runAsync(
            `INSERT INTO tasks (id, title, status, created_at, resolved_at, position, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            task.id,
            task.title,
            task.status,
            task.createdAt,
            task.resolvedAt,
            task.status === 'active' ? index : task.position,
            timestamp,
          );
        }
        await db.execAsync('COMMIT');
      } catch (error) {
        await db.execAsync('ROLLBACK');
        throw error;
      }
    },
  };
}

