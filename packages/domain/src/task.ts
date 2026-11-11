/**
 * The domain is deliberately tiny. Every rule that the product depends on lives
 * here as a pure function so it can be tested without a renderer, reused by the
 * SQL layer and stated plainly in the docs.
 */

/** The product's entire premise: five slots, no more. */
export const MAX_ACTIVE_TASKS = 5;

export const TASK_TITLE_MAX_LENGTH = 140;

export const TASK_STATUSES = ['active', 'done', 'abandoned'] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

/** The two ways a task can leave a slot. Both are first-class outcomes. */
export type Resolution = 'done' | 'abandoned';

export interface Task {
  readonly id: string;
  readonly title: string;
  readonly status: TaskStatus;
  readonly createdAt: number;
  /** Epoch ms when the task left the active slots. `null` while active. */
  readonly resolvedAt: number | null;
  /** Ascending order in the slot list; re-numbered after every mutation. */
  readonly position: number;
}

export interface Capacity {
  readonly used: number;
  readonly max: number;
  readonly remaining: number;
  readonly isFull: boolean;
}

export function isActive(task: Task): boolean {
  return task.status === 'active';
}

export function byPosition(a: Task, b: Task): number {
  return a.position - b.position || a.createdAt - b.createdAt || a.id.localeCompare(b.id);
}

/** Active tasks in slot order. Never mutates the input. */
export function activeTasks(tasks: readonly Task[]): Task[] {
  return tasks.filter(isActive).sort(byPosition);
}

export function capacityOf(tasks: readonly Task[], max: number = MAX_ACTIVE_TASKS): Capacity {
  const used = tasks.reduce((count, task) => (isActive(task) ? count + 1 : count), 0);
  return { used, max, remaining: Math.max(0, max - used), isFull: used >= max };
}

export type TitleIssue = 'empty' | 'too-long';

export type TitleValidation =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly issue: TitleIssue };

/** Collapse whitespace so a title occupies exactly one line of intent. */
export function normalizeTitle(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function validateTitle(raw: string, maxLength: number = TASK_TITLE_MAX_LENGTH): TitleValidation {
  const value = normalizeTitle(raw);
  if (value.length === 0) return { ok: false, issue: 'empty' };
  if (value.length > maxLength) return { ok: false, issue: 'too-long' };
  return { ok: true, value };
}

export function nextPosition(tasks: readonly Task[]): number {
  const active = activeTasks(tasks);
  const last = active.at(-1);
  return last ? last.position + 1 : 0;
}
