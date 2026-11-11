import { addDays, dayKey, startOfDay, startOfWeek } from './dates';
import type { Task } from './task';

/** Number of week columns in the contribution grid, matching the original app. */
export const HEATMAP_WEEKS = 18;

export interface DayBucket {
  readonly key: string;
  readonly timestamp: number;
  readonly done: number;
  readonly abandoned: number;
}

export interface Insights {
  readonly active: number;
  readonly doneToday: number;
  readonly abandonedToday: number;
  readonly doneThisWeek: number;
  readonly doneAllTime: number;
  readonly abandonedAllTime: number;
  /** Consecutive days with at least one completion, allowing today to be empty. */
  readonly streakDays: number;
  readonly heatmap: readonly DayBucket[];
}

function resolvedTasks(tasks: readonly Task[]): Task[] {
  return tasks.filter((task) => task.status !== 'active' && task.resolvedAt !== null);
}

/**
 * Builds the 7 × 18 grid: 17 whole weeks before this week plus this week up to
 * today. The final column is padded with future days so the grid stays square;
 * `timestamp` lets the UI grey out days that have not happened yet.
 */
export function buildHeatmap(tasks: readonly Task[], now: number, weeks: number = HEATMAP_WEEKS): DayBucket[] {
  const counts = new Map<string, { done: number; abandoned: number }>();
  for (const task of resolvedTasks(tasks)) {
    const key = dayKey(task.resolvedAt as number);
    const bucket = counts.get(key) ?? { done: 0, abandoned: 0 };
    if (task.status === 'done') bucket.done += 1;
    else bucket.abandoned += 1;
    counts.set(key, bucket);
  }

  const today = startOfDay(now);
  const firstDay = addDays(startOfWeek(today), -7 * (weeks - 1));
  const buckets: DayBucket[] = [];

  for (let index = 0; index < weeks * 7; index += 1) {
    const timestamp = addDays(firstDay, index);
    const key = dayKey(timestamp);
    const bucket = counts.get(key) ?? { done: 0, abandoned: 0 };
    buckets.push({ key, timestamp, ...bucket });
  }

  return buckets;
}

/**
 * A streak survives an empty today: the morning after a good day should not
 * look like a failure. It resets only once a full day is missed.
 */
export function currentStreak(tasks: readonly Task[], now: number): number {
  const completedDays = new Set(
    resolvedTasks(tasks)
      .filter((task) => task.status === 'done')
      .map((task) => dayKey(task.resolvedAt as number)),
  );

  let cursor = startOfDay(now);
  if (!completedDays.has(dayKey(cursor))) cursor = addDays(cursor, -1);

  let streak = 0;
  while (completedDays.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function summarize(tasks: readonly Task[], now: number): Insights {
  const todayKey = dayKey(now);
  const weekStart = startOfWeek(now);
  const done = tasks.filter((task) => task.status === 'done');
  const abandoned = tasks.filter((task) => task.status === 'abandoned');
  const resolvedOn = (list: readonly Task[], matches: (key: string) => boolean) =>
    list.filter((task) => task.resolvedAt !== null && matches(dayKey(task.resolvedAt))).length;

  return {
    active: tasks.filter((task) => task.status === 'active').length,
    doneToday: resolvedOn(done, (key) => key === todayKey),
    abandonedToday: resolvedOn(abandoned, (key) => key === todayKey),
    doneThisWeek: done.filter((task) => task.resolvedAt !== null && task.resolvedAt >= weekStart).length,
    doneAllTime: done.length,
    abandonedAllTime: abandoned.length,
    streakDays: currentStreak(tasks, now),
    heatmap: buildHeatmap(tasks, now),
  };
}

/**
 * Grouping for the history list: the day a task was resolved, newest first.
 */
export function groupByDay(tasks: readonly Task[]): { key: string; timestamp: number; tasks: Task[] }[] {
  const groups = new Map<string, { key: string; timestamp: number; tasks: Task[] }>();
  for (const task of resolvedTasks(tasks)) {
    const timestamp = task.resolvedAt as number;
    const key = dayKey(timestamp);
    const group = groups.get(key) ?? { key, timestamp: startOfDay(timestamp), tasks: [] };
    group.tasks.push(task);
    groups.set(key, group);
  }
  return [...groups.values()]
    .sort((a, b) => b.timestamp - a.timestamp)
    .map((group) => ({ ...group, tasks: [...group.tasks].sort((a, b) => (b.resolvedAt ?? 0) - (a.resolvedAt ?? 0)) }));
}
