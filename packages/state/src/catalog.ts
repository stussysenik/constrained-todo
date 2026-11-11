import type { MachineKey } from './registry';

/**
 * Implicit state machines found in the product.
 *
 * `replaced` records the boolean soup or hidden flag that the machine makes
 * explicit. `states` and `events` are a declared contract, not a reflection of
 * the implementation: `catalog.test.ts` fails if they drift from the real
 * machine config. `guarantees` are invariants covered by `machines.test.ts`.
 */
export interface MachineDoc {
  readonly id: MachineKey;
  readonly title: string;
  readonly summary: string;
  readonly replaced: string;
  readonly states: readonly string[];
  readonly events: readonly string[];
  readonly guarantees: readonly string[];
}

export const MACHINE_CATALOG: readonly MachineDoc[] = [
  {
    id: 'app',
    title: 'Boot and first-run gate',
    summary:
      'Hydrates the local store, then gates the task list behind onboarding or an explicit degraded screen.',
    replaced: '`isReady` + `isFirstRun` + nullable error, rendered over a half-mounted task list.',
    states: ['loading', 'onboarding', 'onboarding.active', 'onboarding.persisting', 'ready', 'degraded'],
    events: ['ONBOARDING_DONE', 'RETRY'],
    guarantees: [
      'The task list never renders before hydration finishes.',
      'A failed bootstrap has a retry, not a white screen.',
      'Onboarding completion is best-effort and can never trap the user.',
    ],
  },
  {
    id: 'capture',
    title: 'Task capture and capacity gate',
    summary:
      'The add-task composer: closed, blocked by capacity, composing, saving, or failed. Exactly one at a time.',
    replaced: '`isComposerOpen`, `isSaving`, `error`, `isFull` — four booleans with invalid combinations.',
    states: ['closed', 'atCapacity', 'composing', 'saving', 'error'],
    events: ['OPEN', 'CLOSE', 'CHANGE', 'SUBMIT', 'RETRY', 'CAPACITY'],
    guarantees: [
      'A second submit while saving cannot create a second task.',
      'Opening the composer with five active tasks lands in the capacity state, never a silently disabled button.',
      'A failed save keeps the draft so nothing typed is lost.',
      'A capacity change while composing moves to the gate without dropping the draft.',
    ],
  },
  {
    id: 'taskRow',
    title: 'Swipeable task row',
    summary:
      'Per-row gesture lifecycle. Tap or swipe arms a resolution, which is committed once and only once.',
    replaced: '`translateX` + `isCompleting` + `isSwiping`, duplicated across row, list and screen.',
    states: ['resting', 'dragging', 'committing', 'resolved', 'error'],
    events: ['TAP', 'RESOLVE', 'DRAG_START', 'DRAG_MOVE', 'DRAG_END', 'RETRY', 'RESET'],
    guarantees: [
      'Gesture events are ignored while a write is in flight.',
      'Releasing below the threshold always returns to rest without writing.',
      'A tap and a flick cannot both resolve the same task.',
      'A failed write leaves the task in place with a retry path.',
    ],
  },
  {
    id: 'undo',
    title: 'Undo window',
    summary: 'A single reversible release at a time, with a bounded window and a guarded restore.',
    replaced: 'A `setTimeout` in a handler that could close a newer snackbar.',
    states: ['hidden', 'visible', 'restoring'],
    events: ['SHOW', 'UNDO', 'DISMISS'],
    guarantees: [
      'Undo after expiry is ignored, not merely unlikely.',
      'Showing a second item restarts the window instead of leaving a stale timer.',
      'Undo cannot fire twice while a restore is running.',
    ],
  },
  {
    id: 'insights',
    title: 'History and insights read',
    summary: 'Loading, ready, empty, refreshing and retryable error states for the history screen.',
    replaced: '`data && !loading && !error` rendering with an empty array as a stand-in for empty.',
    states: ['idle', 'loading', 'ready', 'empty', 'refreshing', 'error'],
    events: ['LOAD', 'REFRESH', 'RETRY'],
    guarantees: [
      'Refreshing never blanks a populated history screen.',
      'A zero-history account is an explicit empty state, not a spinner that never ends.',
      'A failed refresh keeps the last good data and surfaces the error.',
    ],
  },
  {
    id: 'tasks',
    title: 'Today task list read',
    summary: 'The first read, an explicit empty list, refresh, and retryable read failure for the home screen.',
    replaced: '`tasks = []` + `loaded` + `error`, where a pending read was indistinguishable from completion.',
    states: ['idle', 'loading', 'ready', 'empty', 'refreshing', 'error'],
    events: ['LOAD', 'REFRESH', 'RETRY'],
    guarantees: [
      'The reward state never appears before the first read settles.',
      'Refreshing keeps the last good rows on screen instead of blanking the list.',
      'A failed refresh surfaces the error without discarding local data.',
      'A write that requests a refresh during a read restarts the read, never leaving stale rows.',
      'A first read that fails has a retry path, not a permanent empty screen.',
    ],
  },
  {
    id: 'onboarding',
    title: 'First-run walkthrough',
    summary: 'Three named steps with a visited stack so back always lands on a screen already seen.',
    replaced: '`stepIndex` decremented by one, which desynchronises from what was actually visited.',
    states: ['welcome', 'limit', 'firstTask', 'done'],
    events: ['NEXT', 'BACK', 'FINISH'],
    guarantees: [
      'Back from the first step does nothing.',
      'Back navigation cannot leave the user on an unseen step.',
      'Finish is idempotent from any non-final step.',
    ],
  },
  {
    id: 'transfer',
    title: 'Export and import',
    summary: 'Read-only export, and a destructive import that must be inspected and confirmed.',
    replaced: '`isImporting` with the file parse and the database write in the same try block.',
    states: ['idle', 'exporting', 'exported', 'inspecting', 'confirming', 'applying', 'imported', 'error'],
    events: ['EXPORT', 'IMPORT', 'CONFIRM', 'CANCEL', 'DISMISS', 'RESET'],
    guarantees: [
      'No write can happen before a document has been inspected.',
      'Confirm is ignored while applying, so one file is applied once.',
      'A malformed file produces a recoverable error, never a partial import.',
    ],
  },
];

export function getMachineDoc(id: MachineKey): MachineDoc {
  const doc = MACHINE_CATALOG.find((entry) => entry.id === id);
  if (!doc) throw new Error(`Unknown machine "${id}"`);
  return doc;
}

/** Serializable catalog for agents: no functions, no runtime objects. */
export function getAgentCatalog(): {
  schemaVersion: 1;
  machines: readonly MachineDoc[];
} {
  return { schemaVersion: 1, machines: MACHINE_CATALOG };
}
