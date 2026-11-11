import { fromPromise, setup, assign } from 'xstate';
import { errorMessage } from './errors';

/**
 * Implicit machine #6 — "data transfer".
 *
 * Import is destructive, so it is modelled as inspect → confirm → apply. The
 * UI cannot apply a document it has not inspected, and the same file cannot be
 * applied twice by an impatient double tap.
 */

export const TRANSFER_EVENTS = ['EXPORT', 'IMPORT', 'CONFIRM', 'CANCEL', 'DISMISS', 'RESET'] as const;

export interface ImportPreview {
  readonly taskCount: number;
  readonly documentVersion: number;
  readonly exportedAt: number | null;
}

export interface ExportResult {
  readonly filename: string;
  readonly contents: string;
}

export interface TransferPorts {
  readonly exportDocument: () => Promise<ExportResult>;
  /** Parses and validates without writing anything. */
  readonly inspectImport: (contents: string) => Promise<ImportPreview>;
  readonly applyImport: (contents: string) => Promise<void>;
  readonly onExported?: (result: ExportResult) => void;
  readonly onImported?: (preview: ImportPreview) => void;
}

export interface TransferContext {
  readonly exportResult: ExportResult | null;
  readonly importContents: string | null;
  readonly preview: ImportPreview | null;
  readonly error: string | null;
  readonly ports: TransferPorts;
}

export type TransferEvent =
  | { type: 'EXPORT' }
  | { type: 'IMPORT'; contents: string }
  | { type: 'CONFIRM' }
  | { type: 'CANCEL' }
  | { type: 'DISMISS' }
  | { type: 'RESET' };

export const transferMachine = setup({
  types: {
    context: {} as TransferContext,
    events: {} as TransferEvent,
    input: {} as TransferPorts,
  },
  actors: {
    exportDocument: fromPromise<ExportResult, { ports: TransferPorts }>(({ input }) =>
      input.ports.exportDocument(),
    ),
    inspectImport: fromPromise<ImportPreview, { contents: string; ports: TransferPorts }>(({ input }) =>
      input.ports.inspectImport(input.contents),
    ),
    applyImport: fromPromise<void, { contents: string; ports: TransferPorts }>(({ input }) =>
      input.ports.applyImport(input.contents),
    ),
  },
  actions: {
    setExport: assign({ exportResult: ({ event }) => (event as { output?: ExportResult }).output ?? null }),
    setImport: assign({
      importContents: ({ event }) => (event.type === 'IMPORT' ? event.contents : null),
      error: null,
    }),
    setPreview: assign({ preview: ({ event }) => (event as { output?: ImportPreview }).output ?? null }),
    setError: assign({
      error: ({ event }) => errorMessage((event as { error?: unknown }).error, 'Something went wrong with that file.'),
    }),
    clear: assign({ exportResult: null, importContents: null, preview: null, error: null }),
  },
}).createMachine({
  id: 'transfer',
  initial: 'idle',
  context: ({ input }) => ({
    exportResult: null,
    importContents: null,
    preview: null,
    error: null,
    ports: input,
  }),
  states: {
    idle: {
      on: {
        EXPORT: 'exporting',
        IMPORT: { target: 'inspecting', actions: 'setImport' },
      },
    },
    exporting: {
      invoke: {
        src: 'exportDocument',
        input: ({ context }) => ({ ports: context.ports }),
        onDone: {
          target: 'exported',
          actions: [
            'setExport',
            ({ context }) => {
              if (context.exportResult) context.ports.onExported?.(context.exportResult);
            },
          ],
        },
        onError: { target: 'error', actions: 'setError' },
      },
      on: {},
    },
    exported: { on: { DISMISS: { target: 'idle', actions: 'clear' } } },
    inspecting: {
      invoke: {
        src: 'inspectImport',
        input: ({ context }) => ({ contents: context.importContents ?? '', ports: context.ports }),
        onDone: { target: 'confirming', actions: 'setPreview' },
        onError: { target: 'error', actions: 'setError' },
      },
    },
    /** The only state from which a write is possible. */
    confirming: {
      on: {
        CONFIRM: 'applying',
        CANCEL: { target: 'idle', actions: 'clear' },
      },
    },
    applying: {
      invoke: {
        src: 'applyImport',
        input: ({ context }) => ({ contents: context.importContents ?? '', ports: context.ports }),
        onDone: {
          target: 'imported',
          actions: [
            ({ context }) => {
              if (context.preview) context.ports.onImported?.(context.preview);
            },
          ],
        },
        onError: { target: 'error', actions: 'setError' },
      },
      // CONFIRM is unhandled while applying.
    },
    imported: { on: { DISMISS: { target: 'idle', actions: 'clear' } } },
    error: {
      on: { RESET: { target: 'idle', actions: 'clear' } },
    },
  },
});
