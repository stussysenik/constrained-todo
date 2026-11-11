import { fromPromise, setup, assign } from 'xstate';
import {
  normalizeTitle,
  validateTitle,
  type Capacity,
  type Task,
  type TitleIssue,
} from '@do/domain';
import { errorMessage } from './errors';

/**
 * Implicit machine #1 — "the composer".
 *
 * Before: `isOpen`, `isSaving`, `error`, `isFull` booleans that could all be
 * true at once. After: one machine where saving and editing are mutually
 * exclusive, the capacity gate is a state rather than a conditional, and a
 * second SUBMIT is impossible because `saving` has no handler for it.
 */

export const CAPTURE_EVENTS = ['OPEN', 'CLOSE', 'CHANGE', 'SUBMIT', 'RETRY', 'CAPACITY'] as const;

export interface CapturePorts {
  /** Persists the title. Rejects with a user-facing message. */
  readonly createTask: (title: string) => Promise<Task>;
  readonly onCreated: (task: Task) => void;
  readonly onHaptic?: () => void;
}

export interface CaptureInput extends CapturePorts {
  readonly capacity: Capacity;
}

export interface CaptureContext {
  readonly draft: string;
  readonly issue: TitleIssue | null;
  readonly capacity: Capacity;
  readonly error: string | null;
  readonly ports: CapturePorts;
}

export type CaptureEvent =
  /** OPEN carries capacity so the gate cannot read a stale context. */
  | { type: 'OPEN'; capacity: Capacity }
  | { type: 'CLOSE' }
  | { type: 'CHANGE'; value: string }
  | { type: 'SUBMIT' }
  | { type: 'RETRY' }
  | { type: 'CAPACITY'; capacity: Capacity };

export const captureMachine = setup({
  types: {
    context: {} as CaptureContext,
    events: {} as CaptureEvent,
    input: {} as CaptureInput,
  },
  actors: {
    createTask: fromPromise<Task, { title: string; ports: CapturePorts }>(({ input }) =>
      input.ports.createTask(input.title),
    ),
  },
  guards: {
    isFull: ({ event }) => event.type === 'OPEN' && event.capacity.isFull,
    hasRoom: ({ event }) => event.type === 'CAPACITY' && !event.capacity.isFull,
    canSubmit: ({ context }) => validateTitle(context.draft).ok && !context.capacity.isFull,
    nowFull: ({ context, event }) => event.type === 'CAPACITY' && event.capacity.isFull,
  },
  actions: {
    setDraft: assign({
      draft: ({ event }) => (event.type === 'CHANGE' ? event.value : ''),
      issue: null,
    }),
    setCapacity: assign({
      capacity: ({ context, event }) =>
        event.type === 'CAPACITY' || event.type === 'OPEN' ? event.capacity : context.capacity,
    }),
    showIssue: assign({
      issue: ({ context }) => {
        const result = validateTitle(context.draft);
        return result.ok ? null : result.issue;
      },
    }),
    setError: assign({
      error: ({ event }) => errorMessage((event as { error?: unknown }).error, 'could not save that task.'),
    }),
    reset: assign({ draft: '', issue: null, error: null }),
  },
}).createMachine({
  id: 'capture',
  initial: 'closed',
  context: ({ input }) => ({
    draft: '',
    issue: null,
    capacity: input.capacity,
    error: null,
    ports: { createTask: input.createTask, onCreated: input.onCreated, onHaptic: input.onHaptic },
  }),
  states: {
    closed: {
      on: {
        OPEN: [
          { guard: 'isFull', target: 'atCapacity', actions: 'setCapacity' },
          { target: 'composing', actions: 'setCapacity' },
        ],
        CAPACITY: { actions: 'setCapacity' },
      },
    },
    /** Reached only by opening the composer with all five slots taken. */
    atCapacity: {
      on: {
        CLOSE: { target: 'closed', actions: 'reset' },
        CAPACITY: [
          { guard: 'hasRoom', target: 'composing', actions: 'setCapacity' },
          { actions: 'setCapacity' },
        ],
      },
    },
    composing: {
      on: {
        CHANGE: { actions: ['setDraft'] },
        SUBMIT: [
          { guard: 'canSubmit', target: 'saving', actions: 'showIssue' },
          { actions: 'showIssue' },
        ],
        CLOSE: { target: 'closed', actions: 'reset' },
        CAPACITY: [
          { guard: 'nowFull', target: 'atCapacity', actions: 'setCapacity' },
          { actions: 'setCapacity' },
        ],
      },
    },
    saving: {
      invoke: {
        src: 'createTask',
        input: ({ context }) => ({ title: normalizeTitle(context.draft), ports: context.ports }),
        onDone: {
          target: 'closed',
          actions: [
            'reset',
            ({ context, event }) => {
              context.ports.onCreated(event.output);
              context.ports.onHaptic?.();
            },
          ],
        },
        onError: { target: 'error', actions: 'setError' },
      },
      // No SUBMIT handler: a double tap cannot create two tasks.
    },
    error: {
      on: {
        RETRY: { guard: 'canSubmit', target: 'saving' },
        CHANGE: { target: 'composing', actions: ['setDraft'] },
        CLOSE: { target: 'closed', actions: 'reset' },
        CAPACITY: { actions: 'setCapacity' },
      },
    },
  },
});
