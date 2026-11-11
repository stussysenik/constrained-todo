import { assign, fromPromise, setup } from 'xstate';
import type { Task } from '@do/domain';
import { errorMessage } from './errors';

/**
 * The home read model. `loaded: boolean` plus `tasks: []` cannot tell the
 * difference between "not read yet" and "nothing is left", which is exactly
 * the frame that flashes the reward state before the first read returns.
 *
 * Refreshing is its own state so a local re-read never blanks a list that is
 * already on screen, and a failed refresh keeps the last good rows.
 */

export const TASKS_EVENTS = ['LOAD', 'REFRESH', 'RETRY'] as const;

export interface TasksInput {
  readonly load: () => Promise<readonly Task[]>;
}

export interface TasksContext {
  readonly tasks: readonly Task[];
  readonly error: string | null;
  readonly ports: TasksInput;
}

export type TasksEvent = { type: 'LOAD' } | { type: 'REFRESH' } | { type: 'RETRY' };

export const tasksMachine = setup({
  types: {
    context: {} as TasksContext,
    events: {} as TasksEvent,
    input: {} as TasksInput,
  },
  actors: {
    load: fromPromise<readonly Task[], TasksInput>(({ input }) => input.load()),
  },
  guards: {
    isEmpty: ({ event }) => {
      const tasks = (event as { output?: readonly Task[] }).output;
      return !tasks || tasks.length === 0;
    },
    hasTasks: ({ context }) => context.tasks.length > 0,
  },
  actions: {
    setTasks: assign({
      tasks: ({ event }) => (event as { output?: readonly Task[] }).output ?? [],
      error: null,
    }),
    setError: assign({
      error: ({ event }) => errorMessage((event as { error?: unknown }).error, 'could not read your tasks.'),
    }),
    clearError: assign({ error: null }),
  },
}).createMachine({
  id: 'tasks',
  initial: 'idle',
  context: ({ input }) => ({ tasks: [], error: null, ports: { load: input.load } }),
  states: {
    idle: { on: { LOAD: 'loading', REFRESH: 'loading' } },
    loading: {
      on: {
        REFRESH: { target: 'loading', actions: 'clearError', reenter: true },
      },
      invoke: {
        src: 'load',
        input: ({ context }) => context.ports,
        onDone: [
          { guard: 'isEmpty', target: 'empty', actions: 'setTasks' },
          { target: 'ready', actions: 'setTasks' },
        ],
        onError: { target: 'error', actions: 'setError' },
      },
    },
    ready: {
      on: {
        REFRESH: { target: 'refreshing', actions: 'clearError' },
        LOAD: { target: 'refreshing', actions: 'clearError' },
      },
    },
    empty: {
      on: {
        REFRESH: { target: 'refreshing', actions: 'clearError' },
        LOAD: { target: 'refreshing', actions: 'clearError' },
      },
    },
    refreshing: {
      on: {
        REFRESH: { target: 'refreshing', actions: 'clearError', reenter: true },
      },
      invoke: {
        src: 'load',
        input: ({ context }) => context.ports,
        onDone: [
          { guard: 'isEmpty', target: 'empty', actions: 'setTasks' },
          { target: 'ready', actions: 'setTasks' },
        ],
        onError: [
          { guard: 'hasTasks', target: 'ready', actions: 'setError' },
          { target: 'empty', actions: 'setError' },
        ],
      },
    },
    error: {
      on: {
        RETRY: { target: 'loading', actions: 'clearError' },
        LOAD: { target: 'loading', actions: 'clearError' },
        REFRESH: { target: 'loading', actions: 'clearError' },
      },
    },
  },
});
