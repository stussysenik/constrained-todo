# ADR 0002 — XState for interaction state, and nothing else

**Status:** accepted

## Context

The app has seven hidden state machines: boot, capture, per-row gesture,
undo window, history read, onboarding and import/export. In their implicit form
they are boolean sets (`isSaving`, `isFull`, `error`) with combinations that must
never happen — and eventually do.

## Decision

Every interaction phase is an **XState v5 machine** in `@do/state`, with:

- typed `context`, `events` and `input`;
- side effects injected as ports on the input, never imported;
- a declared entry in `MACHINE_CATALOG` (states, events, guarantees);
- a Vitest suite using `createActor` and, for timers, an injected manual clock.

Server/derived data is **not** duplicated into machines beyond the read model a
screen needs. There is deliberately no TanStack Query: the authoritative source
is the local repository, and a second cache would create a second truth. Query
becomes worthwhile only when a network adapter lands (ADR 0004).

Gesture values that change every frame (`translateX`, progress) stay in
Reanimated shared values. The machine receives semantic edges only. Putting
60fps numbers into actor context would re-render the row and destroy the feel.

## Consequences

- Impossible states become untestable-into-existence: `saving` simply has no
  `SUBMIT` transition, so a double tap cannot create two tasks.
- Reviewers can read a machine and know every reachable UI state; agents can
  inspect live state through the same catalog.
- Boilerplate grows: every machine has input types, a catalog entry and tests.
  That is the price of being able to change behaviour without fear.
- Cross-machine workflows (onboarding → app ready) use explicit events between
  actors rather than shared globals.
