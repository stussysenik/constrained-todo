import { TASK_STATUSES, type Task, type TaskStatus } from '@do/domain';

/**
 * A portable, human-readable document. Import is all-or-nothing: the parser
 * validates every row before anything is written, so a truncated file cannot
 * leave the user with half their history.
 */

export const EXPORT_VERSION = 1;

export interface ExportDocument {
  readonly version: typeof EXPORT_VERSION;
  readonly app: 'do';
  readonly exportedAt: number;
  readonly tasks: readonly Task[];
}

export class ImportError extends Error {
  readonly code = 'import' as const;
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

export function buildExportDocument(tasks: readonly Task[], exportedAt: number = Date.now()): ExportDocument {
  return {
    version: EXPORT_VERSION,
    app: 'do',
    exportedAt,
    tasks: [...tasks].sort((a, b) => a.createdAt - b.createdAt).map((task) => ({ ...task })),
  };
}

export function serializeExport(document: ExportDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseTask(value: unknown, index: number): Task {
  if (!isRecord(value)) throw new ImportError(`task ${index + 1} is not an object.`);
  const { id, title, status, createdAt, resolvedAt, position } = value;

  if (typeof id !== 'string' || id.length === 0) throw new ImportError(`task ${index + 1} has no id.`);
  if (typeof title !== 'string' || title.trim().length === 0) {
    throw new ImportError(`task ${index + 1} has no title.`);
  }
  if (typeof status !== 'string' || !TASK_STATUSES.includes(status as TaskStatus)) {
    throw new ImportError(`task ${index + 1} has an unknown status.`);
  }
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) {
    throw new ImportError(`task ${index + 1} has an invalid creation date.`);
  }
  if (resolvedAt !== null && (typeof resolvedAt !== 'number' || !Number.isFinite(resolvedAt))) {
    throw new ImportError(`task ${index + 1} has an invalid resolution date.`);
  }
  if (typeof position !== 'number' || !Number.isInteger(position) || position < 0) {
    throw new ImportError(`task ${index + 1} has an invalid slot.`);
  }

  return {
    id,
    title,
    status: status as TaskStatus,
    createdAt,
    resolvedAt,
    position,
  };
}

/**
 * Shared with the persisted-snapshot reader. Local storage is external input
 * too: a row written by an older build, a partial write or a hand-edited dev
 * value must not reach the repository as a `Task` because the JSON parsed.
 */
export function parseTaskList(value: unknown): Task[] {
  if (!Array.isArray(value)) throw new ImportError('that export has no task list.');
  const tasks = value.map(parseTask);
  const ids = new Set<string>();
  for (const task of tasks) {
    if (ids.has(task.id)) throw new ImportError(`duplicate task id "${task.id}".`);
    ids.add(task.id);
  }
  return tasks;
}

export function parseExportDocument(raw: string): ExportDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ImportError('that file is not valid JSON.');
  }

  if (!isRecord(parsed)) throw new ImportError('that file is not a do export.');
  if (parsed.app !== 'do') throw new ImportError('that file was not exported by do.');
  if (parsed.version !== EXPORT_VERSION) {
    throw new ImportError(`unsupported export version ${String(parsed.version)}.`);
  }
  if (typeof parsed.exportedAt !== 'number' || !Number.isFinite(parsed.exportedAt)) {
    throw new ImportError('that export has no export date.');
  }
  const tasks = parseTaskList(parsed.tasks);

  return { version: EXPORT_VERSION, app: 'do', exportedAt: parsed.exportedAt, tasks };
}

export function filenameFor(exportedAt: number): string {
  const date = new Date(exportedAt);
  const stamp = `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}-${`${date.getDate()}`.padStart(2, '0')}`;
  return `do-${stamp}.json`;
}
