import { describe, expect, it } from 'vitest';
import type { Task } from '@do/domain';
import { openPersistentTaskRepository, type KeyValueStorage } from './persistent';

const KEY = 'do.tasks.v1';

const task: Task = {
  id: 'task-1',
  title: 'Ship it',
  status: 'active',
  createdAt: 1000,
  resolvedAt: null,
  position: 0,
};

function storage(raw: string | null): KeyValueStorage & { readonly values: Map<string, string> } {
  const values = new Map<string, string>();
  if (raw !== null) values.set(KEY, raw);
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

describe('persisted snapshots', () => {
  it('hydrates a valid snapshot', async () => {
    const disk = storage(JSON.stringify({ version: 1, tasks: [task] }));
    const repo = await openPersistentTaskRepository({ storage: disk });
    expect(await repo.listAll()).toEqual([task]);
  });

  it('discards a row that is not a valid task instead of trusting the cast', async () => {
    const disk = storage(
      JSON.stringify({ version: 1, tasks: [{ ...task, status: 'archived' }] }),
    );
    const repo = await openPersistentTaskRepository({ storage: disk });

    expect(await repo.listAll()).toEqual([]);
    expect(disk.values.has(KEY)).toBe(false);
  });

  it('discards duplicate ids in a snapshot', async () => {
    const disk = storage(JSON.stringify({ version: 1, tasks: [task, task] }));
    const repo = await openPersistentTaskRepository({ storage: disk });

    expect(await repo.listAll()).toEqual([]);
    expect(disk.values.has(KEY)).toBe(false);
  });

  it('discards malformed JSON rather than showing a broken screen', async () => {
    const disk = storage('{');
    const repo = await openPersistentTaskRepository({ storage: disk });

    expect(await repo.listAll()).toEqual([]);
    expect(disk.values.has(KEY)).toBe(false);
  });
});
