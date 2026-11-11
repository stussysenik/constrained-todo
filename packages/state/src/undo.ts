import { fromPromise, setup, assign } from 'xstate';
import type { Resolution, Task } from '@do/domain';
import { errorMessage } from './errors';

/**
 * Implicit machine #3 — "the undo window".
 *
 * It previously existed as a `setTimeout` inside an event handler: the exact
 * pattern that lets a stale timer close a newer snackbar. Here the timer is a
 * state, a second action replaces the first, and undo after expiry is
 * impossible rather than merely unlikely.
 */

/** How long the reversal stays available. */
export const UNDO_WINDOW_MS = 6000;

export const UNDO_EVENTS = ['SHOW', 'UNDO', 'DISMISS'] as const;

export interface Undoable {
  readonly task: Task;
  readonly resolution: Resolution;
  /** Slot index the task should return to when restored. */
  readonly index: number;
}

export interface UndoPorts {
  readonly restore: (item: Undoable) => Promise<void>;
  readonly onRestored?: (item: Undoable) => void;
  readonly onHaptic?: () => void;
}

export interface UndoInput extends UndoPorts {
  readonly windowMs?: number;
}

export interface UndoContext {
  readonly item: Undoable | null;
  readonly error: string | null;
  readonly ports: UndoPorts;
}

export type UndoEvent =
  | { type: 'SHOW'; item: Undoable }
  | { type: 'UNDO' }
  | { type: 'DISMISS' };

export const undoMachine = setup({
  types: {
    context: {} as UndoContext,
    events: {} as UndoEvent,
    input: {} as UndoInput,
  },
  actors: {
    restore: fromPromise<void, { item: Undoable; ports: UndoPorts }>(({ input }) => input.ports.restore(input.item)),
  },
  actions: {
    keep: assign({ item: ({ event }) => (event.type === 'SHOW' ? event.item : null), error: null }),
    forget: assign({ item: null, error: null }),
    setError: assign({
      error: ({ event }) => errorMessage((event as { error?: unknown }).error, 'could not restore that task.'),
    }),
  },
}).createMachine({
  id: 'undo',
  initial: 'hidden',
  context: ({ input }) => ({
    item: null,
    error: null,
    ports: { restore: input.restore, onRestored: input.onRestored, onHaptic: input.onHaptic },
  }),
  states: {
    hidden: {
      on: { SHOW: { target: 'visible', actions: 'keep' } },
    },
    visible: {
      // Numeric delay: the window is short enough that a constant is honest.
      after: {
        [UNDO_WINDOW_MS]: { target: 'hidden', actions: 'forget' },
      },
      on: {
        // `reenter` restarts the expiry timer; a plain self-transition keeps
        // the original deadline, which would close the newer item too early.
        SHOW: { target: 'visible', actions: 'keep', reenter: true },
        UNDO: { target: 'restoring' },
        DISMISS: { target: 'hidden', actions: 'forget' },
      },
    },
    restoring: {
      entry: ({ context }) => context.ports.onHaptic?.(),
      invoke: {
        src: 'restore',
        input: ({ context }) => ({ item: context.item as Undoable, ports: context.ports }),
        onDone: {
          target: 'hidden',
          actions: [
            ({ context }) => {
              if (context.item) context.ports.onRestored?.(context.item);
            },
            'forget',
          ],
        },
        onError: { target: 'visible', actions: 'setError' },
      },
      // UNDO while restoring is ignored: no duplicate restores.
    },
  },
});
