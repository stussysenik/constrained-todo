import { fromPromise, setup, assign } from 'xstate';
import { errorMessage } from './errors';

/**
 * Implicit machine #7 — "app boot".
 *
 * Hydration used to be `isReady` plus a couple of try/catch branches. Making it
 * a machine means the first frame has a name (`loading`), a failure has a name
 * (`degraded`) and onboarding is a gate, not a conditional rendered over the
 * task list.
 */

export const APP_EVENTS = ['ONBOARDING_DONE', 'RETRY'] as const;

export interface BootstrapResult {
  readonly hasOnboarded: boolean;
  readonly activeTaskCount: number;
}

export interface AppPorts {
  readonly bootstrap: () => Promise<BootstrapResult>;
  readonly markOnboarded: () => Promise<void>;
}

export interface AppContext {
  readonly hasOnboarded: boolean;
  readonly activeTaskCount: number;
  readonly error: string | null;
  readonly ports: AppPorts;
}

export type AppEvent = { type: 'ONBOARDING_DONE' } | { type: 'RETRY' };

export const appMachine = setup({
  types: {
    context: {} as AppContext,
    events: {} as AppEvent,
    input: {} as AppPorts,
  },
  actors: {
    bootstrap: fromPromise<BootstrapResult, { ports: AppPorts }>(({ input }) => input.ports.bootstrap()),
    markOnboarded: fromPromise<void, { ports: AppPorts }>(({ input }) => input.ports.markOnboarded()),
  },
  guards: {
    needsOnboarding: ({ event }) => {
      const result = (event as { output?: BootstrapResult }).output;
      return result ? !result.hasOnboarded : false;
    },
  },
  actions: {
    setBoot: assign({
      hasOnboarded: ({ event }) => (event as { output?: BootstrapResult }).output?.hasOnboarded ?? false,
      activeTaskCount: ({ event }) => (event as { output?: BootstrapResult }).output?.activeTaskCount ?? 0,
      error: null,
    }),
    setError: assign({
      error: ({ event }) => errorMessage((event as { error?: unknown }).error, 'could not open your task list.'),
    }),
  },
}).createMachine({
  id: 'app',
  initial: 'loading',
  context: ({ input }) => ({ hasOnboarded: false, activeTaskCount: 0, error: null, ports: input }),
  states: {
    loading: {
      invoke: {
        src: 'bootstrap',
        input: ({ context }) => ({ ports: context.ports }),
        onDone: [
          { guard: 'needsOnboarding', target: 'onboarding', actions: 'setBoot' },
          { target: 'ready', actions: 'setBoot' },
        ],
        onError: { target: 'degraded', actions: 'setError' },
      },
    },
    onboarding: {
      initial: 'active',
      states: {
        active: {
          on: { ONBOARDING_DONE: 'persisting' },
        },
        persisting: {
          invoke: {
            src: 'markOnboarded',
            input: ({ context }) => ({ ports: context.ports }),
            onDone: '#app.ready',
            // Onboarding completion is best-effort: never trap the user here.
            onError: '#app.ready',
          },
        },
      },
    },
    ready: { id: 'app.ready' },
    degraded: {
      on: { RETRY: 'loading' },
    },
  },
});
