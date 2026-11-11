# State machines

<!-- Generated from the machine catalog by `npm run docs:machines`. Do not edit by hand. -->

These are the implicit state machines that were hidden in the product, made explicit.
The catalog (`packages/state/src/catalog.ts`) is the contract shared by the UI, the tests
and any agent inspecting the app.

## app — Boot and first-run gate

Hydrates the local store, then gates the task list behind onboarding or an explicit degraded screen.

**Replaces:** `isReady` + `isFirstRun` + nullable error, rendered over a half-mounted task list.

**States:** `degraded`, `loading`, `onboarding`, `onboarding.active`, `onboarding.persisting`, `ready`

**Events:** `ONBOARDING_DONE`, `RETRY`

**Guarantees**

- The task list never renders before hydration finishes.
- A failed bootstrap has a retry, not a white screen.
- Onboarding completion is best-effort and can never trap the user.

Tests: `packages/state/src/machines.test.ts` (app).

## capture — Task capture and capacity gate

The add-task composer: closed, blocked by capacity, composing, saving, or failed. Exactly one at a time.

**Replaces:** `isComposerOpen`, `isSaving`, `error`, `isFull` — four booleans with invalid combinations.

**States:** `atCapacity`, `closed`, `composing`, `error`, `saving`

**Events:** `CAPACITY`, `CHANGE`, `CLOSE`, `OPEN`, `RETRY`, `SUBMIT`

**Guarantees**

- A second submit while saving cannot create a second task.
- Opening the composer with five active tasks lands in the capacity state, never a silently disabled button.
- A failed save keeps the draft so nothing typed is lost.
- A capacity change while composing moves to the gate without dropping the draft.

Tests: `packages/state/src/machines.test.ts` (capture).

## taskRow — Swipeable task row

Per-row gesture lifecycle. Tap or swipe arms a resolution, which is committed once and only once.

**Replaces:** `translateX` + `isCompleting` + `isSwiping`, duplicated across row, list and screen.

**States:** `committing`, `dragging`, `error`, `resolved`, `resting`

**Events:** `DRAG_END`, `DRAG_MOVE`, `DRAG_START`, `RESET`, `RESOLVE`, `RETRY`, `TAP`

**Guarantees**

- Gesture events are ignored while a write is in flight.
- Releasing below the threshold always returns to rest without writing.
- A tap and a flick cannot both resolve the same task.
- A failed write leaves the task in place with a retry path.

Tests: `packages/state/src/machines.test.ts` (taskRow).

## undo — Undo window

A single reversible release at a time, with a bounded window and a guarded restore.

**Replaces:** A `setTimeout` in a handler that could close a newer snackbar.

**States:** `hidden`, `restoring`, `visible`

**Events:** `DISMISS`, `SHOW`, `UNDO`

**Guarantees**

- Undo after expiry is ignored, not merely unlikely.
- Showing a second item restarts the window instead of leaving a stale timer.
- Undo cannot fire twice while a restore is running.

Tests: `packages/state/src/machines.test.ts` (undo).

## insights — History and insights read

Loading, ready, empty, refreshing and retryable error states for the history screen.

**Replaces:** `data && !loading && !error` rendering with an empty array as a stand-in for empty.

**States:** `empty`, `error`, `idle`, `loading`, `ready`, `refreshing`

**Events:** `LOAD`, `REFRESH`, `RETRY`

**Guarantees**

- Refreshing never blanks a populated history screen.
- A zero-history account is an explicit empty state, not a spinner that never ends.
- A failed refresh keeps the last good data and surfaces the error.

Tests: `packages/state/src/machines.test.ts` (insights).

## tasks — Today task list read

The first read, an explicit empty list, refresh, and retryable read failure for the home screen.

**Replaces:** `tasks = []` + `loaded` + `error`, where a pending read was indistinguishable from completion.

**States:** `empty`, `error`, `idle`, `loading`, `ready`, `refreshing`

**Events:** `LOAD`, `REFRESH`, `RETRY`

**Guarantees**

- The reward state never appears before the first read settles.
- Refreshing keeps the last good rows on screen instead of blanking the list.
- A failed refresh surfaces the error without discarding local data.
- A write that requests a refresh during a read restarts the read, never leaving stale rows.
- A first read that fails has a retry path, not a permanent empty screen.

Tests: `packages/state/src/machines.test.ts` (tasks).

## onboarding — First-run walkthrough

Three named steps with a visited stack so back always lands on a screen already seen.

**Replaces:** `stepIndex` decremented by one, which desynchronises from what was actually visited.

**States:** `done`, `firstTask`, `limit`, `welcome`

**Events:** `BACK`, `FINISH`, `NEXT`

**Guarantees**

- Back from the first step does nothing.
- Back navigation cannot leave the user on an unseen step.
- Finish is idempotent from any non-final step.

Tests: `packages/state/src/machines.test.ts` (onboarding).

## transfer — Export and import

Read-only export, and a destructive import that must be inspected and confirmed.

**Replaces:** `isImporting` with the file parse and the database write in the same try block.

**States:** `applying`, `confirming`, `error`, `exported`, `exporting`, `idle`, `imported`, `inspecting`

**Events:** `CANCEL`, `CONFIRM`, `DISMISS`, `EXPORT`, `IMPORT`, `RESET`

**Guarantees**

- No write can happen before a document has been inspected.
- Confirm is ignored while applying, so one file is applied once.
- A malformed file produces a recoverable error, never a partial import.

Tests: `packages/state/src/machines.test.ts` (transfer).
