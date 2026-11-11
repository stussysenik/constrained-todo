import { fromPromise, setup, assign } from 'xstate';
import type { Insights, Task } from '@do/domain';
import { errorMessage } from './errors';

/**
 * Implicit machine #4 — "the insights fetch".
 *
 * Replaces `{ data, isLoading, error }` with four mutually exclusive states.
 * `refreshing` exists so a pull-to-refresh never blanks a populated screen:
 * stale data stays visible, which is the difference between a calm interface
 * and a flash of empty layout.
 */

export const INSIGHTS_EVENTS = ['LOAD', 'REFRESH', 'RETRY'] as const;

export interface InsightsData {
  readonly insights: Insights;
  readonly history: readonly Task[];
}

export interface InsightsInput {
  readonly load: () => Promise<InsightsData>;
}

export interface InsightsContext {
  readonly data: InsightsData | null;
  readonly error: string | null;
  readonly ports: InsightsInput;
}

export type InsightsEvent = { type: 'LOAD' } | { type: 'REFRESH' } | { type: 'RETRY' };

export const insightsMachine = setup({
  types: {
    context: {} as InsightsContext,
    events: {} as InsightsEvent,
    input: {} as InsightsInput,
  },
  actors: {
    load: fromPromise<InsightsData, { load: () => Promise<InsightsData> }>(({ input }) => input.load()),
  },
  guards: {
    isEmpty: ({ event }) => {
      const data = (event as { output?: InsightsData }).output;
      return !data || (data.insights.doneAllTime === 0 && data.insights.abandonedAllTime === 0);
    },
  },
  actions: {
    setData: assign({
      data: ({ event }) => (event as { output?: InsightsData }).output ?? null,
      error: null,
    }),
    setError: assign({
      error: ({ event }) => errorMessage((event as { error?: unknown }).error, 'could not read your history.'),
    }),
  },
}).createMachine({
  id: 'insights',
  initial: 'idle',
  context: ({ input }) => ({ data: null, error: null, ports: { load: input.load } }),
  states: {
    idle: { on: { LOAD: 'loading', REFRESH: 'loading' } },
    loading: {
      invoke: {
        src: 'load',
        input: ({ context }) => ({ load: context.ports.load }),
        onDone: [
          { guard: 'isEmpty', target: 'empty', actions: 'setData' },
          { target: 'ready', actions: 'setData' },
        ],
        onError: { target: 'error', actions: 'setError' },
      },
    },
    ready: { on: { REFRESH: 'refreshing', LOAD: 'refreshing' } },
    empty: { on: { REFRESH: 'refreshing' } },
    refreshing: {
      invoke: {
        src: 'load',
        input: ({ context }) => ({ load: context.ports.load }),
        onDone: [
          { guard: 'isEmpty', target: 'empty', actions: 'setData' },
          { target: 'ready', actions: 'setData' },
        ],
        // Keep the last good data on screen; a failed refresh is not an empty state.
        onError: { target: 'ready', actions: 'setError' },
      },
    },
    error: {
      on: { RETRY: 'loading', LOAD: 'loading' },
    },
  },
});
