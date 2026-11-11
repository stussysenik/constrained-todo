import { setup, assign } from 'xstate';

/**
 * Implicit machine #5 — "first run".
 *
 * Steps are states, not an index into an array. Back navigation is a real
 * transition guarded by a visited stack, so it can never land on a screen the
 * user has not seen.
 */

export const ONBOARDING_STEPS = ['welcome', 'limit', 'firstTask'] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_EVENTS = ['NEXT', 'BACK', 'FINISH'] as const;

export interface OnboardingInput {
  readonly onFinish: () => void;
}

export interface OnboardingContext {
  readonly visited: readonly OnboardingStep[];
  readonly ports: OnboardingInput;
}

export type OnboardingEvent = { type: 'NEXT' } | { type: 'BACK' } | { type: 'FINISH' };

export const onboardingMachine = setup({
  types: {
    context: {} as OnboardingContext,
    events: {} as OnboardingEvent,
    input: {} as OnboardingInput,
  },
  actions: {
    push: assign({
      visited: ({ context }) => {
        const current = context.visited.at(-1);
        const next: OnboardingStep[] = current ? [...context.visited] : ['welcome'];
        if (current === 'welcome') next.push('limit');
        if (current === 'limit') next.push('firstTask');
        return next;
      },
    }),
    pop: assign({
      visited: ({ context }) => (context.visited.length > 1 ? context.visited.slice(0, -1) : context.visited),
    }),
    finish: ({ context }) => context.ports.onFinish(),
  },
  guards: {
    canGoBack: ({ context }) => context.visited.length > 1,
  },
}).createMachine({
  id: 'onboarding',
  initial: 'welcome',
  context: ({ input }) => ({ visited: ['welcome'], ports: { onFinish: input.onFinish } }),
  states: {
    welcome: {
      on: { NEXT: { target: 'limit', actions: 'push' }, FINISH: { target: 'done', actions: 'finish' } },
    },
    limit: {
      on: {
        NEXT: { target: 'firstTask', actions: 'push' },
        BACK: [{ guard: 'canGoBack', target: 'welcome', actions: 'pop' }],
        FINISH: { target: 'done', actions: 'finish' },
      },
    },
    firstTask: {
      on: {
        NEXT: { target: 'done', actions: 'finish' },
        BACK: [{ guard: 'canGoBack', target: 'limit', actions: 'pop' }],
        FINISH: { target: 'done', actions: 'finish' },
      },
    },
    done: { type: 'final' },
  },
});
