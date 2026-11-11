import { describe, expect, it } from 'vitest';
import type { Task } from '@do/domain';
import {
  buildExportDocument,
  filenameFor,
  ImportError,
  parseExportDocument,
  serializeExport,
  EXPORT_VERSION,
} from './export';

const task: Task = {
  id: 'task-1',
  title: 'Ship it',
  status: 'done',
  createdAt: 1000,
  resolvedAt: 2000,
  position: 0,
};

describe('export documents', () => {
  it('roundtrips through JSON without losing fields', () => {
    const document = buildExportDocument([task], 3000);
    const parsed = parseExportDocument(serializeExport(document));
    expect(parsed).toEqual(document);
    expect(parsed.version).toBe(EXPORT_VERSION);
    expect(parsed.app).toBe('do');
  });

  it('names the file by export date', () => {
    expect(filenameFor(new Date(2026, 2, 8).getTime())).toBe('do-2026-03-08.json');
  });

  it('rejects JSON that is not a do export', () => {
    expect(() => parseExportDocument('not json')).toThrow(ImportError);
    expect(() => parseExportDocument('{"app":"other"}')).toThrow(/not exported by do/);
    expect(() => parseExportDocument('{"app":"do","version":99,"exportedAt":1,"tasks":[]}')).toThrow(
      /Unsupported export version/,
    );
  });

  it('rejects a document with one bad row instead of importing part of it', () => {
    const document = {
      app: 'do',
      version: EXPORT_VERSION,
      exportedAt: 1,
      tasks: [task, { ...task, id: 'task-2', status: 'nope' }],
    };
    expect(() => parseExportDocument(JSON.stringify(document))).toThrow(/unknown status/);
  });

  it('rejects duplicate ids', () => {
    const document = { app: 'do', version: EXPORT_VERSION, exportedAt: 1, tasks: [task, task] };
    expect(() => parseExportDocument(JSON.stringify(document))).toThrow(/Duplicate task id/);
  });

  it('accepts an empty task list', () => {
    const document = { app: 'do', version: EXPORT_VERSION, exportedAt: 1, tasks: [] };
    expect(parseExportDocument(JSON.stringify(document)).tasks).toEqual([]);
  });
});
