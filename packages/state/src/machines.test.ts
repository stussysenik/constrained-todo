import { describe, expect, it, vi } from 'vitest';
import { createActor } from 'xstate';
import { capacityOf, type Task } from '@do/domain';
import { appMachine, type AppPorts } from './app';
import { captureMachine, type CapturePorts } from './capture';
import { insightsMachine, type InsightsData } from './insights';
import { onboardingMachine } from './onboarding';
import { taskRowMachine, type TaskRowPorts } from './task-row';
import { tasksMachine } from './tasks';
import { transferMachine, type TransferPorts } from './transfer';
import { undoMachine, UNDO_WINDOW_MS, type UndoPorts } from './undo';

const NOW = new Date(2026, 2, 18, 12, 0, 0).getTime();

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Ship the thing',
    status: 'active',
    createdAt: NOW,
    resolvedAt: null,
    position: 0,
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function capturePorts(overrides: Partial<CapturePorts> = {}): CapturePorts {
  return {
    createTask: vi.fn(async () => task()),
    onCreated: vi.fn(),
    onHaptic: vi.fn(),
    ...overrides,
  };
}

function manualClock() {
  let nextId = 1;
  const timers = new Map<number, { at: number; run: () => void }>();
  let now = 0;
  return {
    clock: {
      setTimeout: (run: () => void, timeout: number) => {
        const id = nextId++;
        timers.set(id, { at: now + timeout, run });
        return id;
      },
      clearTimeout: (id: number) => {
        timers.delete(id);
      },
    },
    advance(ms: number) {
      now += ms;
      for (const [id, timer] of [...timers.entries()]) {
        if (timer.at <= now) {
          timers.delete(id);
          timer.run();
        }
      }
    },
  };
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('capture machine', () => {
  it('walks closed → composing → saving → closed and normalises the title', async () => {
    const ports = capturePorts();
    const actor = createActor(captureMachine, { input: { ...ports, capacity: capacityOf([]) } }).start();

    actor.send({ type: 'OPEN', capacity: capacityOf([]) });
    expect(actor.getSnapshot().value).toBe('composing');

    actor.send({ type: 'CHANGE', value: '  ship   the thing  ' });
    actor.send({ type: 'SUBMIT' });
    expect(actor.getSnapshot().value).toBe('saving');

    await settle();
    expect(actor.getSnapshot().value).toBe('closed');
    expect(ports.createTask).toHaveBeenCalledWith('ship the thing');
    expect(ports.onCreated).toHaveBeenCalledTimes(1);
    expect(actor.getSnapshot().context.draft).toBe('');
  });

  it('ignores a second submit while saving (rapid double tap)', async () => {
    const pending = deferred<Task>();
    const ports = capturePorts({ createTask: vi.fn(() => pending.promise) });
    const actor = createActor(captureMachine, { input: { ...ports, capacity: capacityOf([]) } }).start();

    actor.send({ type: 'OPEN', capacity: capacityOf([]) });
    actor.send({ type: 'CHANGE', value: 'only once' });
    actor.send({ type: 'SUBMIT' });
    actor.send({ type: 'SUBMIT' });
    actor.send({ type: 'SUBMIT' });

    expect(ports.createTask).toHaveBeenCalledTimes(1);
    pending.resolve(task());
    await settle();
    expect(ports.onCreated).toHaveBeenCalledTimes(1);
  });

  it('never submits an empty or whitespace-only title', () => {
    const ports = capturePorts();
    const actor = createActor(captureMachine, { input: { ...ports, capacity: capacityOf([]) } }).start();

    actor.send({ type: 'OPEN', capacity: capacityOf([]) });
    actor.send({ type: 'CHANGE', value: '   ' });
    actor.send({ type: 'SUBMIT' });

    expect(actor.getSnapshot().value).toBe('composing');
    expect(actor.getSnapshot().context.issue).toBe('empty');
    expect(ports.createTask).not.toHaveBeenCalled();
  });

  it('blocks opening the composer when all five slots are taken', () => {
    const full = Array.from({ length: 5 }, (_, index) => task({ id: `t${index}`, position: index }));
    const actor = createActor(captureMachine, { input: { ...capturePorts(), capacity: capacityOf(full) } }).start();

    actor.send({ type: 'OPEN', capacity: capacityOf(full) });
    expect(actor.getSnapshot().value).toBe('atCapacity');
  });

  it('gates on the capacity carried by the event, not a stale context', () => {
    const actor = createActor(captureMachine, { input: { ...capturePorts(), capacity: capacityOf([]) } }).start();
    const full = Array.from({ length: 5 }, (_, index) => task({ id: `t${index}` }));

    actor.send({ type: 'OPEN', capacity: capacityOf(full) });
    expect(actor.getSnapshot().value).toBe('atCapacity');
    expect(actor.getSnapshot().context.capacity.isFull).toBe(true);
  });

  it('keeps the draft when capacity fills up mid-compose, and resumes when a slot frees', () => {
    const actor = createActor(captureMachine, { input: { ...capturePorts(), capacity: capacityOf([]) } }).start();
    const full = Array.from({ length: 5 }, (_, index) => task({ id: `t${index}` }));

    actor.send({ type: 'OPEN', capacity: capacityOf([]) });
    actor.send({ type: 'CHANGE', value: 'half typed' });
    actor.send({ type: 'CAPACITY', capacity: capacityOf(full) });

    expect(actor.getSnapshot().value).toBe('atCapacity');
    expect(actor.getSnapshot().context.draft).toBe('half typed');

    actor.send({ type: 'CAPACITY', capacity: capacityOf([]) });
    expect(actor.getSnapshot().value).toBe('composing');
    expect(actor.getSnapshot().context.draft).toBe('half typed');
  });

  it('keeps the draft and offers retry when the write fails', async () => {
    const createTask = vi
      .fn<() => Promise<Task>>()
      .mockRejectedValueOnce(new Error('Disk is full'))
      .mockResolvedValueOnce(task());
    const ports = capturePorts({ createTask: vi.fn(() => createTask()) });
    const actor = createActor(captureMachine, { input: { ...ports, capacity: capacityOf([]) } }).start();

    actor.send({ type: 'OPEN', capacity: capacityOf([]) });
    actor.send({ type: 'CHANGE', value: 'try me' });
    actor.send({ type: 'SUBMIT' });
    await settle();

    expect(actor.getSnapshot().value).toBe('error');
    expect(actor.getSnapshot().context.draft).toBe('try me');
    expect(actor.getSnapshot().context.error).toBe('Disk is full');

    actor.send({ type: 'RETRY' });
    await settle();
    expect(actor.getSnapshot().value).toBe('closed');
    expect(ports.onCreated).toHaveBeenCalledTimes(1);
  });
});

describe('task row machine', () => {
  const rowPorts = (overrides: Partial<TaskRowPorts> = {}): TaskRowPorts => ({
    commit: vi.fn(async () => {}),
    onResolved: vi.fn(),
    onError: vi.fn(),
    onArmed: vi.fn(),
    ...overrides,
  });

  it('completes on tap and never twice', async () => {
    const ports = rowPorts();
    const actor = createActor(taskRowMachine, { input: { ...ports, task: task() } }).start();

    actor.send({ type: 'TAP' });
    actor.send({ type: 'TAP' });
    await settle();

    expect(ports.commit).toHaveBeenCalledTimes(1);
    expect(ports.commit).toHaveBeenCalledWith(task(), 'done');
    expect(actor.getSnapshot().value).toBe('resolved');
    expect(ports.onResolved).toHaveBeenCalledWith(task(), 'done');
  });

  it('arms on a swipe past the threshold and abandons on release', async () => {
    const ports = rowPorts();
    const actor = createActor(taskRowMachine, { input: { ...ports, task: task() } }).start();

    actor.send({ type: 'DRAG_START' });
    actor.send({ type: 'DRAG_MOVE', dx: -140, velocityX: 0, width: 360 });
    expect(actor.getSnapshot().context.resolution).toBe('abandoned');
    expect(actor.getSnapshot().context.armed).toBe(true);

    actor.send({ type: 'DRAG_END' });
    await settle();
    expect(ports.commit).toHaveBeenCalledWith(task(), 'abandoned');
  });

  it('returns to rest when released before the threshold', () => {
    const ports = rowPorts();
    const actor = createActor(taskRowMachine, { input: { ...ports, task: task() } }).start();

    actor.send({ type: 'DRAG_START' });
    actor.send({ type: 'DRAG_MOVE', dx: 40, velocityX: 0, width: 360 });
    actor.send({ type: 'DRAG_END' });

    expect(actor.getSnapshot().value).toBe('resting');
    expect(actor.getSnapshot().context.armed).toBe(false);
    expect(ports.commit).not.toHaveBeenCalled();
  });

  it('refuses to start a drag while the write is in flight', async () => {
    const pending = deferred<void>();
    const ports = rowPorts({ commit: vi.fn(() => pending.promise) });
    const actor = createActor(taskRowMachine, { input: { ...ports, task: task() } }).start();

    actor.send({ type: 'TAP' });
    actor.send({ type: 'DRAG_START' });
    actor.send({ type: 'DRAG_MOVE', dx: 300, velocityX: 0, width: 360 });
    actor.send({ type: 'DRAG_END' });

    expect(actor.getSnapshot().value).toBe('committing');
    expect(actor.getSnapshot().context.resolution).toBe('done');

    pending.resolve();
    await settle();
    expect(ports.commit).toHaveBeenCalledTimes(1);
  });

  it('rolls back to an error state and retries the same resolution', async () => {
    const commit = vi
      .fn<(task: Task, resolution: 'done' | 'abandoned') => Promise<void>>()
      .mockRejectedValueOnce(new Error('Locked'))
      .mockResolvedValueOnce();
    const ports = rowPorts({ commit: vi.fn((t: Task, r: 'done' | 'abandoned') => commit(t, r)) });
    const actor = createActor(taskRowMachine, { input: { ...ports, task: task() } }).start();

    actor.send({ type: 'TAP' });
    await settle();
    expect(actor.getSnapshot().value).toBe('error');
    expect(ports.onError).toHaveBeenCalledWith('Locked');

    actor.send({ type: 'RETRY' });
    await settle();
    expect(actor.getSnapshot().value).toBe('resolved');
    expect(commit).toHaveBeenCalledTimes(2);
  });
});

describe('undo machine', () => {
  const item = { task: task(), resolution: 'done' as const, index: 0 };

  it('expires after the window', () => {
    const clock = manualClock();
    const ports: UndoPorts = { restore: vi.fn(async () => {}) };
    const actor = createActor(undoMachine, { input: ports, clock: clock.clock }).start();

    actor.send({ type: 'SHOW', item });
    expect(actor.getSnapshot().value).toBe('visible');

    clock.advance(UNDO_WINDOW_MS + 1);
    expect(actor.getSnapshot().value).toBe('hidden');
    expect(actor.getSnapshot().context.item).toBeNull();
  });

  it('restores once and closes', async () => {
    const clock = manualClock();
    const ports: UndoPorts = { restore: vi.fn(async () => {}), onRestored: vi.fn() };
    const actor = createActor(undoMachine, { input: ports, clock: clock.clock }).start();

    actor.send({ type: 'SHOW', item });
    actor.send({ type: 'UNDO' });
    actor.send({ type: 'UNDO' });
    await settle();

    expect(ports.restore).toHaveBeenCalledTimes(1);
    expect(ports.onRestored).toHaveBeenCalledWith(item);
    expect(actor.getSnapshot().value).toBe('hidden');
  });

  it('ignores undo after the window has closed', async () => {
    const clock = manualClock();
    const ports: UndoPorts = { restore: vi.fn(async () => {}) };
    const actor = createActor(undoMachine, { input: ports, clock: clock.clock }).start();

    actor.send({ type: 'SHOW', item });
    clock.advance(UNDO_WINDOW_MS + 1);
    actor.send({ type: 'UNDO' });
    await settle();

    expect(ports.restore).not.toHaveBeenCalled();
    expect(actor.getSnapshot().value).toBe('hidden');
  });

  it('restarts the window when a newer item replaces the current one', () => {
    const clock = manualClock();
    const ports: UndoPorts = { restore: vi.fn(async () => {}) };
    const actor = createActor(undoMachine, { input: ports, clock: clock.clock }).start();
    const newer = { ...item, task: task({ id: 'task-2' }) };

    actor.send({ type: 'SHOW', item });
    clock.advance(UNDO_WINDOW_MS - 1000);
    actor.send({ type: 'SHOW', item: newer });
    clock.advance(1000);

    expect(actor.getSnapshot().value).toBe('visible');
    expect(actor.getSnapshot().context.item).toEqual(newer);
  });

  it('stays visible with a message when restoring fails', async () => {
    const clock = manualClock();
    const ports: UndoPorts = { restore: vi.fn(async () => Promise.reject(new Error('No slot'))) };
    const actor = createActor(undoMachine, { input: ports, clock: clock.clock }).start();

    actor.send({ type: 'SHOW', item });
    actor.send({ type: 'UNDO' });
    await settle();

    expect(actor.getSnapshot().value).toBe('visible');
    expect(actor.getSnapshot().context.error).toBe('No slot');
  });
});

describe('insights machine', () => {
  const data: InsightsData = {
    insights: {
      active: 1,
      doneToday: 2,
      abandonedToday: 0,
      doneThisWeek: 4,
      doneAllTime: 9,
      abandonedAllTime: 1,
      streakDays: 3,
      heatmap: [],
    },
    history: [],
  };

  it('loads into a ready state', async () => {
    const actor = createActor(insightsMachine, { input: { load: async () => data } }).start();
    actor.send({ type: 'LOAD' });
    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
    expect(actor.getSnapshot().context.data).toEqual(data);
  });

  it('distinguishes an empty account from loading', async () => {
    const empty: InsightsData = { insights: { ...data.insights, doneAllTime: 0, abandonedAllTime: 0 }, history: [] };
    const actor = createActor(insightsMachine, { input: { load: async () => empty } }).start();
    actor.send({ type: 'LOAD' });
    await settle();
    expect(actor.getSnapshot().value).toBe('empty');
  });

  it('retries after a failure', async () => {
    const load = vi.fn<() => Promise<InsightsData>>().mockRejectedValueOnce(new Error('Corrupt')).mockResolvedValueOnce(data);
    const actor = createActor(insightsMachine, { input: { load } }).start();

    actor.send({ type: 'LOAD' });
    await settle();
    expect(actor.getSnapshot().value).toBe('error');

    actor.send({ type: 'RETRY' });
    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
  });

  it('keeps the last good data when a refresh fails', async () => {
    const load = vi
      .fn<() => Promise<InsightsData>>()
      .mockResolvedValueOnce(data)
      .mockRejectedValueOnce(new Error('Offline'));
    const actor = createActor(insightsMachine, { input: { load } }).start();

    actor.send({ type: 'LOAD' });
    await settle();
    actor.send({ type: 'REFRESH' });
    expect(actor.getSnapshot().value).toBe('refreshing');
    expect(actor.getSnapshot().context.data).toEqual(data);

    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
    expect(actor.getSnapshot().context.data).toEqual(data);
    expect(actor.getSnapshot().context.error).toBe('Offline');
  });
});

describe('tasks machine', () => {
  const tasks = [task()];

  it('does not expose an empty list before the first read settles', async () => {
    const pending = deferred<readonly Task[]>();
    const actor = createActor(tasksMachine, { input: { load: () => pending.promise } }).start();

    expect(actor.getSnapshot().value).toBe('idle');
    actor.send({ type: 'LOAD' });
    expect(actor.getSnapshot().value).toBe('loading');

    pending.resolve(tasks);
    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
  });

  it('distinguishes a settled empty list from a pending one', async () => {
    const actor = createActor(tasksMachine, { input: { load: async () => [] } }).start();
    actor.send({ type: 'LOAD' });
    await settle();
    expect(actor.getSnapshot().value).toBe('empty');
  });

  it('retries after a failed first read', async () => {
    const load = vi
      .fn<() => Promise<readonly Task[]>>()
      .mockRejectedValueOnce(new Error('Unreadable store'))
      .mockResolvedValueOnce(tasks);
    const actor = createActor(tasksMachine, { input: { load } }).start();

    actor.send({ type: 'LOAD' });
    await settle();
    expect(actor.getSnapshot().value).toBe('error');

    actor.send({ type: 'RETRY' });
    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
    expect(actor.getSnapshot().context.tasks).toEqual(tasks);
  });

  it('keeps the last good rows when a refresh fails', async () => {
    const load = vi
      .fn<() => Promise<readonly Task[]>>()
      .mockResolvedValueOnce(tasks)
      .mockRejectedValueOnce(new Error('Offline'));
    const actor = createActor(tasksMachine, { input: { load } }).start();

    actor.send({ type: 'LOAD' });
    await settle();
    actor.send({ type: 'REFRESH' });
    expect(actor.getSnapshot().value).toBe('refreshing');
    expect(actor.getSnapshot().context.tasks).toEqual(tasks);

    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
    expect(actor.getSnapshot().context.tasks).toEqual(tasks);
    expect(actor.getSnapshot().context.error).toBe('Offline');
  });

  it('restarts a read when a write asks for a refresh mid-flight', async () => {
    const first = deferred<readonly Task[]>();
    const second = deferred<readonly Task[]>();
    const load = vi
      .fn<() => Promise<readonly Task[]>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const actor = createActor(tasksMachine, { input: { load } }).start();

    actor.send({ type: 'LOAD' });
    expect(actor.getSnapshot().value).toBe('loading');

    actor.send({ type: 'REFRESH' });
    first.resolve([]);
    await settle();
    expect(actor.getSnapshot().value).toBe('loading');

    second.resolve(tasks);
    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
    expect(actor.getSnapshot().context.tasks).toEqual(tasks);
  });

  it('keeps a settled empty list empty when a refresh fails', async () => {
    const load = vi
      .fn<() => Promise<readonly Task[]>>()
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error('Offline'));
    const actor = createActor(tasksMachine, { input: { load } }).start();

    actor.send({ type: 'LOAD' });
    await settle();
    expect(actor.getSnapshot().value).toBe('empty');

    actor.send({ type: 'REFRESH' });
    await settle();
    expect(actor.getSnapshot().value).toBe('empty');
    expect(actor.getSnapshot().context.error).toBe('Offline');
  });
});

describe('onboarding machine', () => {
  it('tracks visited steps and unwinds them', () => {
    const onFinish = vi.fn();
    const actor = createActor(onboardingMachine, { input: { onFinish } }).start();

    expect(actor.getSnapshot().value).toBe('welcome');
    actor.send({ type: 'BACK' });
    expect(actor.getSnapshot().value).toBe('welcome');

    actor.send({ type: 'NEXT' });
    actor.send({ type: 'NEXT' });
    expect(actor.getSnapshot().value).toBe('firstTask');
    expect(actor.getSnapshot().context.visited).toEqual(['welcome', 'limit', 'firstTask']);

    actor.send({ type: 'BACK' });
    expect(actor.getSnapshot().value).toBe('limit');
    actor.send({ type: 'BACK' });
    expect(actor.getSnapshot().value).toBe('welcome');
    expect(actor.getSnapshot().context.visited).toEqual(['welcome']);
  });

  it('finishes idempotently', () => {
    const onFinish = vi.fn();
    const actor = createActor(onboardingMachine, { input: { onFinish } }).start();

    actor.send({ type: 'FINISH' });
    actor.send({ type: 'FINISH' });
    expect(actor.getSnapshot().value).toBe('done');
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});

describe('app machine', () => {
  const ports = (overrides: Partial<AppPorts> = {}): AppPorts => ({
    bootstrap: vi.fn(async () => ({ hasOnboarded: true, activeTaskCount: 2 })),
    markOnboarded: vi.fn(async () => {}),
    ...overrides,
  });

  it('boots straight to ready for a returning user', async () => {
    const actor = createActor(appMachine, { input: ports() }).start();
    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
    expect(actor.getSnapshot().context.activeTaskCount).toBe(2);
  });

  it('gates first run behind onboarding and persists completion', async () => {
    const appPorts = ports({ bootstrap: vi.fn(async () => ({ hasOnboarded: false, activeTaskCount: 0 })) });
    const actor = createActor(appMachine, { input: appPorts }).start();
    await settle();

    expect(actor.getSnapshot().value).toMatchObject({ onboarding: 'active' });
    actor.send({ type: 'ONBOARDING_DONE' });
    await settle();

    expect(actor.getSnapshot().value).toBe('ready');
    expect(appPorts.markOnboarded).toHaveBeenCalledTimes(1);
  });

  it('recovers from a failed bootstrap', async () => {
    const appPorts = ports({
      bootstrap: vi
        .fn<() => Promise<{ hasOnboarded: boolean; activeTaskCount: number }>>()
        .mockRejectedValueOnce(new Error('Unreadable store'))
        .mockResolvedValueOnce({ hasOnboarded: true, activeTaskCount: 0 }),
    });
    const actor = createActor(appMachine, { input: appPorts }).start();

    await settle();
    expect(actor.getSnapshot().value).toBe('degraded');
    expect(actor.getSnapshot().context.error).toBe('Unreadable store');

    actor.send({ type: 'RETRY' });
    await settle();
    expect(actor.getSnapshot().value).toBe('ready');
  });
});

describe('transfer machine', () => {
  const ports = (overrides: Partial<TransferPorts> = {}): TransferPorts => ({
    exportDocument: vi.fn(async () => ({ filename: 'do-2026-03-18.json', contents: '{"version":1}' })),
    inspectImport: vi.fn(async () => ({ taskCount: 3, documentVersion: 1, exportedAt: NOW })),
    applyImport: vi.fn(async () => {}),
    onExported: vi.fn(),
    onImported: vi.fn(),
    ...overrides,
  });

  it('exports and publishes the document', async () => {
    const transferPorts = ports();
    const actor = createActor(transferMachine, { input: transferPorts }).start();

    actor.send({ type: 'EXPORT' });
    await settle();

    expect(actor.getSnapshot().value).toBe('exported');
    expect(transferPorts.onExported).toHaveBeenCalledWith({ filename: 'do-2026-03-18.json', contents: '{"version":1}' });
  });

  it('requires inspection and confirmation before writing', async () => {
    const transferPorts = ports();
    const actor = createActor(transferMachine, { input: transferPorts }).start();

    actor.send({ type: 'IMPORT', contents: '{"version":1,"tasks":[]}' });
    await settle();
    expect(actor.getSnapshot().value).toBe('confirming');
    expect(actor.getSnapshot().context.preview).toMatchObject({ taskCount: 3 });
    expect(transferPorts.applyImport).not.toHaveBeenCalled();

    actor.send({ type: 'CONFIRM' });
    actor.send({ type: 'CONFIRM' });
    await settle();

    expect(transferPorts.applyImport).toHaveBeenCalledTimes(1);
    expect(actor.getSnapshot().value).toBe('imported');
  });

  it('cancelling a preview never writes', async () => {
    const transferPorts = ports();
    const actor = createActor(transferMachine, { input: transferPorts }).start();

    actor.send({ type: 'IMPORT', contents: 'nope' });
    await settle();
    actor.send({ type: 'CANCEL' });

    expect(actor.getSnapshot().value).toBe('idle');
    expect(transferPorts.applyImport).not.toHaveBeenCalled();
  });

  it('turns a malformed file into a recoverable error', async () => {
    const transferPorts = ports({
      inspectImport: vi.fn(async () => Promise.reject(new Error('Not a do export'))),
    });
    const actor = createActor(transferMachine, { input: transferPorts }).start();

    actor.send({ type: 'IMPORT', contents: 'garbage' });
    await settle();
    expect(actor.getSnapshot().value).toBe('error');
    expect(actor.getSnapshot().context.error).toBe('Not a do export');

    actor.send({ type: 'RESET' });
    expect(actor.getSnapshot().value).toBe('idle');
  });
});
