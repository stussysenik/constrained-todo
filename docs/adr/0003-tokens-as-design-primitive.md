# ADR 0003 — Tokens and semantic roles, not a styling library

**Status:** accepted

## Context

The product must be monochrome, easy to re-skin, and visually consistent across
three platforms. Utility-CSS approaches (Tachyons, Tailwind) are attractive but
do not exist for React Native; RN needs style objects.

## Decision

Recreate the *idea* of mathematical utilities in a typed RN primitive layer:

- numeric scales for spacing, type, radii, motion and layout in `tokens.ts`;
- twelve-step neutral ramps plus a semantic role map in `theme.ts`;
- a `Box` primitive whose props are scale steps (`p={4}`, `gap={2}`, `bg="canvas"`);
- `Text` bound to type variants and semantic tones;
- a `ThemeProvider` that resolves light/dark from preference or system and
  accepts one accent or a replacement neutral ramp.

Components may not contain raw hex values or arbitrary spacing. The palette's hex
values exist only in `tokens.ts`.

## Consequences

- Re-skinning is one object. `createTheme({ accent, neutrals })` changes the whole
  product; the `tokens.test.ts` suite checks contrast and scale integrity.
- The system is intentionally small. There is no component library to learn, and
  no runtime style engine.
- Some expressive freedom is lost: a one-off layout uses `Box` composition rather
  than a bespoke style block. That is the intended trade.
- Motion tokens are plain numbers and cubic-bezier arrays so the same values work
  in Reanimated, CSS and tests.
