# constrained-todo

## What this product is
A minimalist task manager with exactly five active tasks, two outcomes (complete / let‑go), undo within 6 s, local‑first storage, no accounts, explicit state‑machines, token‑based design. Built as a design‑engineering study.

## Quick start (developer)
```bash
npm install           # install dependencies
npm run dev:app       # Expo dev server for Expo Go (scan the QR code)
npm run web           # Expo web at http://localhost:8081
npm run check         # type‑check + 113 tests
```

`bun run dev:app` starts the same server when using Bun. Run Expo through these
root scripts: the app lives in `apps/mobile`, and starting Expo from the
repository root has no app entry and will fail to bundle.

## Contributing (developer)
1. **Add a machine** – follow the catalog in `packages/state` and the contract in `AGENTS.md`.
2. **Add a screen** – create `apps/mobile/src/app/<route>.tsx`, use `Box/Text/Button` from `@do/design`.
3. **Run tests** – `npm test` runs Vitest; `npm run check` enforces type‑safety and docs drift.
4. **Submit a PR** – ensure `npm run check` passes, regenerate machine docs (`npm run docs:machines`), and verify the flow on Expo web (and iOS/Android if possible).

## Product owner notes
- The five‑slot ceiling is intentional; any change requires an ADR in `docs/adr/`.
- Two outcomes: tap the circle = complete; swipe = complete or let‑go (reversible for 6 s).
- All user‑visible strings are calm, lower‑case, no exclamation marks.
- Accessibility: minimum 44 pt touch targets, visible focus outline, outcomes conveyed by glyph/position, not colour alone.
- Data never leaves the device; SQLite on iOS, KV on web.

## How to raise an issue / request
- Open a GitHub Issue with a clear title and minimal reproduction steps.
- Label as `question`, `bug`, or `enhancement`.
- For design changes, reference an ADR in `docs/adr/`.
