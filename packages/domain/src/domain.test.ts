import { describe, expect, it } from 'vitest';
import {
  activeTasks,
  buildHeatmap,
  capacityOf,
  currentStreak,
  dayKey,
  groupByDay,
  MAX_ACTIVE_TASKS,
  nextPosition,
  normalizeTitle,
  resolveSwipe,
  startOfDay,
  summarize,
  validateTitle,
  type Task,
} from './index';

const NOW = new Date(2026, 2, 18, 12, 0, 0).getTime(); // Wednesday 18 March 2026

function task(overrides: Partial<Task> & Pick<Task, 'id'>): Task {
  return {
    title: overrides.id,
    status: 'active',
    createdAt: NOW - 1000,
    resolvedAt: null,
    position: 0,
    ...overrides,
  };
}

function doneOn(id: string, offsetDays: number, status: Task['status'] = 'done'): Task {
  const resolvedAt = new Date(2026, 2, 18 - offsetDays, 9, 0, 0).getTime();
  return task({ id, status, resolvedAt, createdAt: resolvedAt - 3600_000 });
}

describe('capacity', () => {
  it('allows exactly five active tasks', () => {
    const five = Array.from({ length: MAX_ACTIVE_TASKS }, (_, index) => task({ id: `t${index}` }));
    expect(capacityOf(five)).toEqual({ used: 5, max: 5, remaining: 0, isFull: true });
    expect(capacityOf(five.slice(0, 4))).toEqual({ used: 4, max: 5, remaining: 1, isFull: false });
  });

  it('does not count resolved tasks against the limit', () => {
    const tasks = [task({ id: 'a' }), task({ id: 'b', status: 'done', resolvedAt: NOW })];
    expect(capacityOf(tasks).used).toBe(1);
  });

  it('keeps slot order stable and independent of insertion order', () => {
    const tasks = [task({ id: 'b', position: 2 }), task({ id: 'a', position: 0 }), task({ id: 'c', position: 1 })];
    expect(activeTasks(tasks).map((entry) => entry.id)).toEqual(['a', 'c', 'b']);
    expect(nextPosition(tasks)).toBe(3);
  });
});

describe('titles', () => {
  it('collapses whitespace and trims', () => {
    expect(normalizeTitle('  ship   the   thing \n')).toBe('ship the thing');
  });

  it('rejects empty and over-long titles', () => {
    expect(validateTitle('   ')).toEqual({ ok: false, issue: 'empty' });
    expect(validateTitle('x'.repeat(141))).toEqual({ ok: false, issue: 'too-long' });
    expect(validateTitle('  five slots  ')).toEqual({ ok: true, value: 'five slots' });
  });
});

describe('swipe resolution', () => {
  const width = 360;

  it('stays neutral inside the dead zone', () => {
    expect(resolveSwipe({ dx: 3, velocityX: 2000, width })).toMatchObject({ intent: null, armed: false, progress: 0 });
  });

  it('arms completion when dragged past the threshold to the right', () => {
    const armed = resolveSwipe({ dx: width * 0.4, velocityX: 0, width });
    expect(armed.intent).toBe('done');
    expect(armed.armed).toBe(true);
    expect(armed.progress).toBe(1);
  });

  it('does not arm below the threshold at rest', () => {
    const pending = resolveSwipe({ dx: width * 0.2, velocityX: 0, width });
    expect(pending.intent).toBe('done');
    expect(pending.armed).toBe(false);
    expect(pending.progress).toBeCloseTo(0.2 / 0.34, 3);
  });

  it('treats a decisive left flick as abandonment even before the threshold', () => {
    const flick = resolveSwipe({ dx: -30, velocityX: -1400, width });
    expect(flick).toMatchObject({ intent: 'abandoned', armed: true });
  });

  it('ignores a flick that fights the drag direction', () => {
    const flick = resolveSwipe({ dx: -30, velocityX: 1400, width });
    expect(flick.armed).toBe(false);
  });

  it('clamps the translation so the row cannot fly off screen', () => {
    expect(resolveSwipe({ dx: 5000, velocityX: 0, width }).translation).toBeCloseTo(width * 1.15, 5);
  });
});

describe('insights', () => {
  it('summarises today, this week and all time', () => {
    const tasks = [doneOn('a', 0), doneOn('b', 0), doneOn('c', 1), doneOn('d', 30), doneOn('e', 0, 'abandoned')];
    const insights = summarize(tasks, NOW);
    expect(insights).toMatchObject({
      active: 0,
      doneToday: 2,
      abandonedToday: 1,
      doneAllTime: 4,
      abandonedAllTime: 1,
    });
    expect(insights.doneThisWeek).toBeGreaterThanOrEqual(3);
  });

  it('keeps a streak alive when today is still empty', () => {
    expect(currentStreak([doneOn('a', 1), doneOn('b', 2), doneOn('c', 3)], NOW)).toBe(3);
  });

  it('breaks a streak once a full day is missed', () => {
    expect(currentStreak([doneOn('a', 2), doneOn('b', 3)], NOW)).toBe(0);
  });

  it('counts an empty today as part of the streak once something is completed', () => {
    expect(currentStreak([doneOn('a', 0), doneOn('b', 1), doneOn('c', 2)], NOW)).toBe(3);
  });

  it('builds a square 18-week heatmap ending this week', () => {
    const heatmap = buildHeatmap([doneOn('a', 0), doneOn('b', 0), doneOn('c', 40)], NOW);
    expect(heatmap).toHaveLength(18 * 7);
    const today = heatmap.find((day) => day.key === dayKey(NOW));
    expect(today).toMatchObject({ done: 2, abandoned: 0 });
    expect(heatmap.at(-1)?.timestamp).toBeGreaterThan(startOfDay(NOW));
  });

  it('groups history by day, newest first', () => {
    const groups = groupByDay([doneOn('old', 3), doneOn('new', 0), doneOn('mid', 1)]);
    expect(groups.map((group) => group.tasks[0]?.id)).toEqual(['new', 'mid', 'old']);
  });
});
