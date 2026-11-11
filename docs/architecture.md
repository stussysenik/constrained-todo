# Architecture

## Shape

```
┌──────────────────────────────────────────────────────────────────┐
│ apps/mobile — Expo Router                                        │
│                                                                  │
│  routes ──components──┬── useTaskList (read model)               │
│                       ├── useMachine (capture, row, undo, …)     │
│                       └── useAgentPublish → AgentBridge          │
└───────────────┬─────────────────────────┬────────────────────────┘
                │                         │
      ┌─────────▼─────────┐     ┌─────────▼──────────┐
      │ @do/state         │     │ @do/data           │
      │ machines + catalog│     │ port + adapters    │
      │ no I/O, ports ✓   │     │ no React ✓         │
      └─────────┬─────────┘     └─────────┬──────────┘
                │                         │
                └───────────┬─────────────┘
                    ┌───────▼───────┐
                    │ @do/domain    │  pure rules, no dependencies
                    └───────▲───────┘
                            │
                    ┌───────┴───────┐
                    │ @do/design    │  tokens + primitives (RN peers only)
                    └───────────────┘
```

`@do/design` does not depend on the domain: visuals are not allowed to know
product rules. `@do/state` does not depend on design or data: machines are
rendered, not rendering.

## Why a monorepo

The product is small enough that a single app folder would work. It is split
because the three concerns have genuinely different testability requirements:

- **domain** runs in milliseconds in Node, with no renderer.
- **state** runs in Node with injected ports, so every edge case is a unit test.
- **data** runs the same contract against three adapters, including real SQLite
  via `node:sqlite`.
- **design** is the only package that needs React Native, and it is deliberately
  thin.

This is also why the app has no path aliases and no build step for packages:
Metro resolves the TypeScript sources directly, tests import the same sources,
and there is exactly one copy of every rule.

## Request and interaction flow

1. `AppProvider` starts `appMachine`. Its `bootstrap` port loads preferences and
   opens the repository, then reports whether onboarding is needed.
2. While `appMachine` is `loading`, the *root layout* renders a single-line
   splash. The gate wraps the whole navigator, not one route: a cold deep link
   to `/history` or `/settings` cannot reach `useRepository()` before hydration.
   A failure lands in `degraded` with a retry; no screen renders early.
3. `useTaskList(repo)` starts `tasksMachine` and exposes one read model: the
   machine owns pending, empty, ready, refreshing and retryable failure; the
   hook derives active tasks, capacity and insights from the last good rows.
4. Each row owns a `taskRowMachine`. Gestures update shared values at 60fps and
   notify the machine only on semantic edges. Committing invokes the injected
   `commit` port, which writes through the repository.
5. A resolved row animates out, then reports to the screen, which shows the undo
   bar by sending `SHOW` to `undoMachine`. Undo invokes `restore`, which writes
   through the same port.
6. History mounts `insightsMachine`, which loads through the same repository and
   distinguishes `ready`, `empty`, `refreshing` and `error`.

## State ownership

| Kind of state | Owner | Example |
|---|---|---|
| Product rules | `@do/domain` pure functions | five-slot limit, swipe arming |
| Interaction phases | `@do/state` machines | saving, dragging, confirming |
| High-frequency gesture values | Reanimated shared values | `translateX`, label opacity |
| Persisted data | `@do/data` repository | tasks, resolution timestamps |
| Device preferences | `apps/mobile/src/lib/preferences.ts` | appearance, haptics, onboarding |

The rule that keeps this honest: **if two values must never disagree, they are
one state**. If a value changes every frame, it is not a state.

## Persistence

`TaskRepository` is the port. Three implementations satisfy it:

| Adapter | Platform | Notes |
|---|---|---|
| `openSqliteTaskRepository` | iOS, Android, tests | Capacity enforced in the INSERT's `WHERE`; slot uniqueness enforced by a partial unique index; migrations are append-only and transactional |
| `openPersistentTaskRepository` | web | Snapshots the reference in-memory store to AsyncStorage; writes are serialised through a queue |
| `createMemoryTaskRepository` | tests | The reference semantics, ~100 lines |

`repository.test.ts` runs the same 20+ cases against all three, including a real
SQLite database via Node's built-in `node:sqlite`. The SQL that enforces the
limit is therefore not merely reviewed, it is executed.

Import is all-or-nothing: `parseExportDocument` validates every row before
`replaceAll` runs inside a transaction. The web snapshot reader is external
input too, so it runs the same `parseTaskList` validation instead of casting
`JSON.parse` to a `Snapshot`; a bad row or duplicate id discards the snapshot
and starts clean.

## Failure handling

Failures are recoverable in place, never modal:

- Boot failure → `degraded` screen with retry.
- Capture failure → `error` state, draft preserved, retry available.
- Row write failure → `error` state on the row, task stays, retry offered.
- Undo failure → the bar stays with the reason; the task remains released.
- Refresh failure → last good data stays; the error is inline.
- Import failure → error state with a close action; nothing was written.

## Platform notes

- **iOS / Android**: `expo-sqlite` adapter, `expo-haptics`, native share sheet.
- **Web**: single-page Expo Router build, AsyncStorage snapshot adapter,
  keyboard-operable controls, hover and focus states, download-based export.
- **Reduced motion**: `useReducedMotion` switches motion-token durations to
  `instant` for rows, the snackbar, the loading skeleton and the switch.
- Native folders are generated (Continuous Native Generation). Never edit
  `ios/` or `android/` by hand; configure through `app.json`.

## Agent experience

`AgentBridge` is a tiny observable store. Machines publish a normalised state
(`dragging`, `onboarding.active`, …) plus a small serialisable detail object.
`getAgentView()` returns the static catalog and the live session. The inspector
route renders that payload and can copy it. This is the app-level analogue of
`GET /session/state`, without pretending a local app is a server.

## Testing strategy

| Layer | Tool | What it proves |
|---|---|---|
| Domain | Vitest | Rules, streak semantics, heatmap shape, swipe geometry |
| Machines | Vitest (`createActor`, manual clock) | Every guarantee in the catalog; double-actions; rollbacks; delayed expiry |
| Persistence | Vitest + `node:sqlite` | One contract, three adapters; migrations; atomic replace |
| Design | Vitest | Scale monotonicity, WCAG AA contrast, theme serialisation |
| Docs | Vitest | Catalog and generated markdown cannot drift from the code |

Not yet in the repository: component-interaction tests (React Native Testing
Library) and Playwright visual regression. The web build is exercised manually
during development; adding Playwright is the next testing investment and is
listed in the README's limitations rather than claimed here.

## Future seams

- **Sync**: add `updated_at`-based outbox + conflict rules; the schema already
  stores `updated_at` and client-generated ids. Import/export becomes the backup
  path rather than the only path.
- **Widgets**: a separate native target reading the same SQLite database through
  app-group configuration.
- **New adapters**: a `TaskRepository` for a remote API behind the same contract,
  plus TanStack Query at the *edge* only if network latency makes caching needed.
