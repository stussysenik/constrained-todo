# AGENTS.md
> Governance: project deltas from the global bases (`~/Desktop/opencode-setup/AGENTS.md` for OpenCode, `~/Desktop/claude-md/CLAUDE.md` for Claude Code); this file wins on conflict. This file is a design decision — propose, quote the diff, wait for yes, then edit.


Guidance for humans and coding agents working in this repository. Read this first;
`apps/mobile/AGENTS.md` adds Expo-specific notes, and `docs/` holds the long form.

## What this is

`do` is a constrained task manager: exactly five active tasks, two deliberate
outcomes (complete or let go), and an honest local history. It is a recreation
of a real product, built as a design-engineering study.

The product is deliberately small. The engineering is not: every interaction is
an explicit state machine, every visual value is a token, and every storage
adapter satisfies one contract.

## Non-negotiables

1. **Interaction state is a machine.** If a screen can be in two states at once
   under your change, model it in `packages/state`. No `isLoading && !error`
   rendering. No booleans that can contradict each other.
2. **Rules live in the domain.** The five-slot limit, title validation, swipe
   arming, streaks and aggregation are pure functions in `packages/domain`,
   covered by tests. Components do not re-implement them.
3. **Numbers come from tokens.** Spacing, type, radii, motion and colour come
   from `@do/design`. A raw hex colour or a stray `padding: 13` in a component is
   a review failure. (Gesture math and data visualisation may derive numbers
   from tokens; they may not invent their own scale.)
4. **Persistence is behind the port.** Screens receive a `TaskRepository`. No
   component imports SQLite. No storage-specific branch outside
   `apps/mobile/src/lib/repository.ts`.
5. **Strict TypeScript.** No `any`, no `@ts-ignore`, no non-null assertions on
   external data. Parse unknown input; do not cast it.
6. **Accessibility is part of the component.** Every control has a role, a
   label, a focus style on web, a 44pt target, and a disabled state that is not
   colour-only.
7. **No dead code.** No commented-out blocks, no speculative abstractions, no
   TODOs without an owner and an issue.

## Repository map

```
apps/mobile/            Expo app (iOS, Android, web) — routes and composition
  src/app/              expo-router routes: one file per screen
  src/components/       app-level compositions (row, composer, heatmap…)
  src/lib/              platform adapters (repository, preferences, haptics…)
  src/providers/        composition root: app machine, repo, agent bridge

packages/domain/        pure product rules (no React, no storage, no I/O)
packages/state/         XState machines, machine catalog, agent bridge
packages/data/          persistence port, SQLite/KV/memory adapters, migrations, export
packages/design/        tokens, semantic themes, primitives
docs/                   product, architecture, design system, generated machine docs, ADRs
.rea/                   reverse-engineering evidence and protocol
```

Dependency direction is enforced by review, not by tooling:

```
apps/mobile → state, data, design, domain
state       → domain
data        → domain
design      → nothing (React Native peers only)
domain      → nothing
```

No package may import from `apps/mobile`. No package may import another
package's internals (`@do/domain/src/...`); use its index.

## Commands

```bash
npm install                 # once, at the repository root
npm run web                 # Expo web dev server
npm run ios                 # Expo iOS (needs Xcode)
npm run test                # Vitest: domain, machines, data contract, tokens
npm run typecheck           # packages + app
npm run check               # typecheck + tests (the gate)
npm run docs:machines       # regenerate docs/state-machines.md from the catalog
```

`npm run check` must pass before a change is reviewable. CI runs the same two
commands.

## Adding or changing a state machine

1. Define it in `packages/state/src/<name>.ts` with `setup({ types, guards, actions, actors })`.
   Type the context, the event union and the input. Never type events as `any`.
2. Inject effects as ports on the machine input (a promise-returning function),
   not by importing the repository. The machine stays testable in Node.
3. Decide what belongs in **state** (mutually exclusive phases) and what belongs
   in **context** (high-frequency gesture numbers, drafts). Do not create states
   for values that change every frame.
4. Add the machine to `MACHINE_REGISTRY` in `registry.ts`.
5. Add its entry to `MACHINE_CATALOG` in `catalog.ts` with states, events and the
   guarantees the machine provides. `catalog.test.ts` fails on drift.
6. Add a test per guarantee in `machines.test.ts`. Name the behaviour, not the
   transition ("ignores a second submit while saving").
7. Run `npm run docs:machines` to regenerate the docs.

## Adding a screen

- Create `apps/mobile/src/app/<route>.tsx`. Use `Screen` for the frame, and
  `Box`/`Text`/`Button`/`Hairline` from `@do/design` for everything inside.
- Data comes from `useTaskList(repo)` for the task list, or a machine that loads
  its own read model. Do not fetch in `useEffect` and store the result in
  multiple booleans.
- Publish machine state for agents with `useAgentPublish(id, snapshot.value)`.
- Every interactive control needs an `accessibilityLabel`. Icons are always
  decorative and hidden from screen readers unless they carry meaning.

## Theme and style

- `ThemeProvider` resolves `light` or `dark` from the user preference or the
  system, and accepts one accent. Components ask for semantic roles
  (`textMuted`, `border`, `canvas`) — never for a neutral step by number.
- The palette is 12 neutral steps in both appearances. `NEUTRALS` in
  `packages/design/src/tokens.ts` is the only place hex values are allowed.
- Borders are hairlines. There are no shadows: separation comes from space,
  weight and inversion.
- Motion durations and easing curves come from `MOTION`. Respect reduced motion
  by using the token `instant` duration when the OS asks for it.

## Accessibility contract

- Minimum touch target: 44 × 44 pt (`layout.controlHeight`).
- The task circle is a `checkbox` with `checked` state; rows expose custom
  accessibility actions for complete and let go.
- Focus is always visible on web (2px outline, 2px offset).
- Text contrast meets WCAG AA in both appearances; `tokens.test.ts` asserts it.
- Never rely on colour alone: outcome is carried by glyph, position and copy.

## Agent experience (AX)

Agents get two stable surfaces:

- **Static contract:** `getAgentCatalog()` returns `{ schemaVersion, machines }`
  with id, title, summary, states, events, and guarantees. It is JSON-safe and
  drift-tested against the implementations.
- **Live state:** `AgentBridge` publishes `{ state, depth, updatedAt, detail }`
  per machine. `getSessionState()` and `getAgentView()` return JSON-safe
  snapshots. The dev-only `/inspector` route renders exactly this payload.

If you add a machine, publish it, add it to the catalog, and it shows up in the
inspector and in the docs automatically.

## Review checklist

- Does any new boolean combination describe an impossible state? Model it.
- Is there a test that fails if the invariant is removed?
- Are all user-visible strings calm, lower-case and free of exclamation marks?
- Does the change work on web without hover (touch), and on native without a
  mouse? Keyboard: can you add, submit, close and undo with the keyboard?
- Are failures recoverable in place (retry, draft kept, last good data) rather
  than a modal or a blank screen?
- Did you run `npm run check`, and did the machine docs regenerate cleanly?

## Definition of done

A change is done when: `npm run check` passes, machine docs are current, the
affected flow has been exercised in the web build (or the limitation is stated),
and this file plus the relevant `docs/` page still describe reality.
