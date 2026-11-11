import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MAX_ACTIVE_TASKS, type Task } from '@do/domain';
import { createMemoryTaskRepository } from './memory';
import { openPersistentTaskRepository, type KeyValueStorage } from './persistent';
import { openSqliteTaskRepository, type RunResult, type SqliteDriver, type SqlValue } from './sqlite';
import { CapacityError, type TaskRepository } from './types';

/**
 * One contract, three adapters. If a rule only works on SQLite, this suite
 * fails: that is the point of the port.
 */

interface Harness {
  readonly repo: TaskRepository;
  readonly tick: (ms?: number) => number;
  readonly close: () => void;
}

function makeClock(start = new Date(2026, 2, 18, 9, 0, 0).getTime()) {
  let current = start;
  return {
    now: () => current,
    tick: (ms = 1000) => {
      current += ms;
      return current;
    },
  };
}

function fakeStorage(): KeyValueStorage & { readonly values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => {
      values.set(key, value);
    },
    removeItem: async (key) => {
      values.delete(key);
    },
  };
}

function nodeSqliteDriver(): SqliteDriver & { readonly db: DatabaseSync } {
  const db = new DatabaseSync(':memory:');
  const normalize = (result: unknown): RunResult => ({
    changes: Number((result as { changes?: number | bigint }).changes ?? 0),
  });
  return {
    db,
    execAsync: async (sql) => {
      db.exec(sql);
    },
    runAsync: async (sql, ...params: SqlValue[]) => normalize(db.prepare(sql).run(...params)),
    getAllAsync: async <T,>(sql: string, ...params: SqlValue[]) =>
      db.prepare(sql).all(...params) as unknown as T[],
    getFirstAsync: async <T,>(sql: string, ...params: SqlValue[]) =>
      (db.prepare(sql).get(...params) ?? null) as unknown as T | null,
  };
}

const adapters: [string, () => Promise<Harness>][] = [
  [
    'memory',
    async () => {
      const clock = makeClock();
      return { repo: createMemoryTaskRepository({ now: clock.now }), tick: clock.tick, close: () => {} };
    },
  ],
  [
    'persistent',
    async () => {
      const clock = makeClock();
      const repo = await openPersistentTaskRepository({ storage: fakeStorage(), now: clock.now });
      return { repo, tick: clock.tick, close: () => {} };
    },
  ],
  [
    'sqlite',
    async () => {
      const clock = makeClock();
      const driver = nodeSqliteDriver();
      const repo = await openSqliteTaskRepository({ db: driver, now: clock.now });
      return { repo, tick: clock.tick, close: () => driver.db.close() };
    },
  ],
];

describe.each(adapters)('repository contract (%s)', (_name, createHarness) => {
  it('accepts five tasks and rejects the sixth', async () => {
    const { repo, close } = await createHarness();
    for (let index = 0; index < MAX_ACTIVE_TASKS; index += 1) {
      await repo.add(`task ${index}`);
    }
    await expect(repo.add('one too many')).rejects.toBeInstanceOf(CapacityError);
    expect(await repo.countActive()).toBe(MAX_ACTIVE_TASKS);
    close();
  });

  it('keeps new tasks at the end of the slot order', async () => {
    const { repo, tick, close } = await createHarness();
    const first = await repo.add('first');
    tick();
    const second = await repo.add('second');
    const active = await repo.listActive();
    expect(active.map((task) => task.id)).toEqual([first.id, second.id]);
    expect(active.map((task) => task.position)).toEqual([0, 1]);
    close();
  });

  it('resolves idempotently and stamps the resolution time once', async () => {
    const { repo, tick, close } = await createHarness();
    const task = await repo.add('finish me');
    tick(5000);
    const resolvedAt = tick(0);
    await repo.resolve(task.id, 'done');
    await repo.resolve(task.id, 'done');
    tick(5000);
    await repo.resolve(task.id, 'done');

    const active = await repo.listActive();
    expect(active).toHaveLength(0);
    const resolved = await repo.listResolved();
    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.resolvedAt).toBe(resolvedAt);
    close();
  });

  it('rejects a restore when every slot is taken', async () => {
    const { repo, close } = await createHarness();
    const task = await repo.add('reversible');
    await repo.resolve(task.id, 'abandoned');
    for (let index = 0; index < MAX_ACTIVE_TASKS; index += 1) await repo.add(`filler ${index}`);

    await expect(repo.restore(task, 0)).rejects.toBeInstanceOf(CapacityError);
    close();
  });

  it('restores a task into the slot it came from', async () => {
    const { repo, close } = await createHarness();
    const a = await repo.add('a');
    const b = await repo.add('b');
    const c = await repo.add('c');
    await repo.resolve(b.id, 'done');

    await repo.restore(b, 1);
    const active = await repo.listActive();
    expect(active.map((task) => task.title)).toEqual(['a', 'b', 'c']);
    expect(active.map((task) => task.position)).toEqual([0, 1, 2]);
    expect(active[1]?.resolvedAt).toBeNull();
    expect(a.id).not.toBe(b.id);
    expect((await repo.listAll()).map((task) => task.id).sort()).toEqual([a.id, b.id, c.id].sort());
    expect(await repo.listResolved()).toEqual([]);
    close();
  });

  it('replaces the dataset atomically for import', async () => {
    const { repo, close } = await createHarness();
    await repo.add('old');
    const imported: Task[] = [
      { id: 'imp-1', title: 'imported', status: 'active', createdAt: 1, resolvedAt: null, position: 0 },
      { id: 'imp-2', title: 'finished', status: 'done', createdAt: 2, resolvedAt: 3, position: 0 },
    ];

    await repo.replaceAll(imported);
    const all = await repo.listAll();
    expect(all.map((task) => task.id).sort()).toEqual(['imp-1', 'imp-2']);
    expect(await repo.countActive()).toBe(1);
    close();
  });

  it('is safe to open twice (migrations are idempotent)', async () => {
    const clock = makeClock();
    const driver = nodeSqliteDriver();
    const first = await openSqliteTaskRepository({ db: driver, now: clock.now });
    await first.add('persists');
    const second = await openSqliteTaskRepository({ db: driver, now: clock.now });
    expect((await second.listActive()).map((task) => task.title)).toEqual(['persists']);
    driver.db.close();
  });
});
