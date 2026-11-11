import { fromPromise, setup, assign } from 'xstate';
import { resolveSwipe, type Resolution, type Task } from '@do/domain';
import { errorMessage } from './errors';

/**
 * Implicit machine #2 — "the swipeable row".
 *
 * The bug this removes: a row could be dragged while its completion was still
 * in flight, or committed twice by a flick plus a tap. `committing` accepts no
 * gesture events, so those interleavings are unrepresentable.
 *
 * Gesture geometry is context, not state, on purpose: it changes every frame
 * and would produce a 60fps stream of transitions. The *semantic* states stay
 * tiny and readable, which is what humans and agents actually need.
 */

export const TASK_EVENTS = ['TAP', 'RESOLVE', 'DRAG_START', 'DRAG_MOVE', 'DRAG_END', 'RETRY', 'RESET'] as const;

export interface TaskRowPorts {
  /** Persists the resolution. Rejects to roll the row back. */
  readonly commit: (task: Task, resolution: Resolution) => Promise<void>;
  readonly onResolved: (task: Task, resolution: Resolution) => void;
  readonly onError?: (message: string) => void;
  readonly onArmed?: (armed: boolean) => void;
}

export interface TaskRowInput extends TaskRowPorts {
  readonly task: Task;
}

export interface TaskRowContext {
  readonly task: Task;
  readonly resolution: Resolution | null;
  readonly armed: boolean;
  readonly progress: number;
  readonly error: string | null;
  readonly ports: TaskRowPorts;
}

export type TaskRowEvent =
  | { type: 'TAP' }
  | { type: 'RESOLVE'; resolution: Resolution }
  | { type: 'DRAG_START' }
  | { type: 'DRAG_MOVE'; dx: number; velocityX: number; width: number }
  | { type: 'DRAG_END' }
  | { type: 'RETRY' }
  | { type: 'RESET' };

export const taskRowMachine = setup({
  types: {
    context: {} as TaskRowContext,
    events: {} as TaskRowEvent,
    input: {} as TaskRowInput,
  },
  actors: {
    commit: fromPromise<void, { task: Task; resolution: Resolution; ports: TaskRowPorts }>(({ input }) =>
      input.ports.commit(input.task, input.resolution),
    ),
  },
  guards: {
    isArmed: ({ context }) => context.armed && context.resolution !== null,
  },
  actions: {
    trackSwipe: assign({
      armed: ({ context, event }) => {
        if (event.type !== 'DRAG_MOVE') return context.armed;
        return resolveSwipe(event).armed;
      },
      progress: ({ context, event }) => {
        if (event.type !== 'DRAG_MOVE') return context.progress;
        return resolveSwipe(event).progress;
      },
      resolution: ({ context, event }) => {
        if (event.type !== 'DRAG_MOVE') return context.resolution;
        return resolveSwipe(event).intent;
      },
    }),
    clearSwipe: assign({ armed: false, progress: 0, resolution: null }),
    setResolution: assign({
      resolution: ({ event }) => {
        if (event.type === 'TAP') return 'done';
        if (event.type === 'RESOLVE') return event.resolution;
        return null;
      },
    }),
    setError: assign({
      error: ({ event }) => errorMessage((event as { error?: unknown }).error, 'Could not update that task.'),
    }),
    clearError: assign({ error: null }),
    notifyArmed: ({ context }) => context.ports.onArmed?.(context.armed),
  },
}).createMachine({
  id: 'taskRow',
  initial: 'resting',
  context: ({ input }) => ({
    task: input.task,
    resolution: null,
    armed: false,
    progress: 0,
    error: null,
    ports: { commit: input.commit, onResolved: input.onResolved, onError: input.onError, onArmed: input.onArmed },
  }),
  states: {
    resting: {
      on: {
        TAP: { target: 'committing', actions: ['clearError', 'setResolution'] },
        RESOLVE: { target: 'committing', actions: ['clearError', 'setResolution'] },
        DRAG_START: { target: 'dragging', actions: 'clearError' },
      },
    },
    dragging: {
      on: {
        DRAG_MOVE: { actions: 'trackSwipe' },
        DRAG_END: [
          {
            guard: 'isArmed',
            target: 'committing',
            actions: 'notifyArmed',
          },
          { target: 'resting', actions: ['clearSwipe', 'notifyArmed'] },
        ],
      },
    },
    committing: {
      invoke: {
        src: 'commit',
        input: ({ context }) => ({
          task: context.task,
          resolution: context.resolution ?? 'done',
          ports: context.ports,
        }),
        onDone: {
          target: 'resolved',
          actions: ({ context }) => {
            context.ports.onResolved(context.task, context.resolution ?? 'done');
          },
        },
        onError: {
          target: 'error',
          actions: [
            'setError',
            ({ context, event }) => {
              const message = errorMessage((event as { error?: unknown }).error, 'Could not update that task.');
              context.ports.onError?.(message);
            },
          ],
        },
      },
      // Gesture events are intentionally unhandled while the write is in flight.
    },
    resolved: {
      on: { RESET: { target: 'resting', actions: ['clearSwipe', 'clearError'] } },
    },
    error: {
      on: {
        RETRY: { target: 'committing' },
        RESET: { target: 'resting', actions: ['clearSwipe', 'clearError'] },
      },
    },
  },
});
