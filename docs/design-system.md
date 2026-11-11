# Design system

The design system is a **primitive**, not a theme pack: the product ships in
black and white, and one accent is the entire re-skin surface. Everything visual
is derived from scales, so a new screen looks native to the product without a
designer in the room.

## Identity

Scandinavian, editorial, monochrome.

- Ink on paper. No gradients, no shadows, no rounding for its own sake.
- Hierarchy comes from **scale and weight**, not colour.
- Separation comes from **space and hairlines**, not cards.
- Numbers are the hero. A screen opens with two oversized numerals and a quiet
  label, exactly like the product's reference screenshots.
- Motion is short, eased, and never celebratory for its own sake.

## Scales

| Token | Values | Rule |
|---|---|---|
| `SPACING_STEPS` | 0, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96 | 4pt grid with a 2pt half-step; no arbitrary paddings |
| `TYPE` | micro 11, caption 12, label 13, body 15, title 17, heading 22, statement 26, numeral 56 | Tracking tightens as size grows (`-2.8` at numeral) |
| `RADII` | 0, 2, 4, 8, 12, 20, full | Small radii: the interface should read as printed |
| `MOTION.duration` | 0, 120, 200, 320, 520 | `fast` for state feedback, `base` for exit, `deliberate` for sheets |
| `MOTION.easing` | standard, emphasized, exit | Cubic-bezier arrays shared with CSS |
| `LAYOUT` | content 560, gutter 24, row 60, control 44 | The reading column never exceeds 560pt |

## Colour

Twelve neutral steps per appearance, Radix-shaped but anchored on true black for
the dark theme (the original product is black, not charcoal).

```
light:  #fcfcfc … #1c1c1c       dark: #000000 … #f2f2f2
```

Components never use a step number. They use semantic roles:

| Role | Meaning |
|---|---|
| `canvas` | page background |
| `surface` | a raised or inset surface |
| `text` / `textMuted` / `textSubtle` | three levels of information |
| `border` / `borderStrong` | hairlines and control outlines |
| `inverse` / `onInverse` | snackbar, primary action, selected segment |
| `accent` / `onAccent` | interactive emphasis; defaults to ink |
| `critical` | destructive emphasis; defaults to ink |
| `focus` | focus ring; defaults to ink |

Contrast is tested: `text` on `canvas` and on `surface`, and `onInverse` on
`inverse`, meet WCAG AA (4.5:1) in both appearances. `textMuted` meets 3:1.

### Making it yours

`createTheme({ appearance, accent, onAccent, neutrals })` returns a complete
theme. Pass `neutrals` for a warm paper palette, or `accent` for a single colour
of emphasis. Nothing else changes: layout, type and motion are structural.

## Typography

The stack is the platform's Helvetica lineage — `Helvetica Neue` on iOS and web,
`sans-serif` on Android — so the product feels like a printed page on every
platform. Numerals use `fontVariant: ['tabular-nums']` wherever they can change.
Dynamic type is enabled everywhere (`allowFontScaling`).

## Primitives

| Primitive | Contract |
|---|---|
| `Box` | token-stepped padding, gap, background, border and radius; no raw numbers |
| `Text` | variant + semantic tone + weight/tabular overrides |
| `Button` | solid / outline / quiet; resolves hover, pressed, focus, disabled |
| `Pressable` | platform press semantics, 44pt minimum, visible focus |
| `Hairline` | one physical pixel; the only divider |
| `Icon` | five monochrome shapes drawn from primitives — no icon dependency |
| `Stat` | numeral + label, the signature composition |
| `Screen` | safe area + centred reading column + pinned footer |

App-level compositions (`TaskRow`, `CaptureBar`, `Heatmap`, `UndoBar`,
`EmptyState`) are built only from these primitives.

## Motion

- **Rows**: spring back below threshold; `withTiming` out at 200ms when resolved.
- **Lists**: rows unmount with a layout transition so the remaining slots settle.
- **Snackbar**: fade/slide in at 120ms, out at 120ms.
- **Haptics**: a tick when a swipe arms, a success/warning notification when an
  outcome commits.
- Nothing bounces twice. Nothing loops. Nothing animates on scroll.

Reduced motion: durations are tokens, so a screen can pass `instant` without
changing structure. Wiring the OS `prefers-reduced-motion` flag into the provider
is a known follow-up; the tokens are the seam.

## Interaction states

Every interactive element is designed in five states: default, hover (web),
pressed, focus (web + TV), disabled. Disabled is opacity plus an announced
`accessibilityState`, never colour alone.

## Writing

Calm, lower-case, no exclamation marks. "five is the limit." "time to relax."
"let go." The interface never scolds the user for releasing a task, and never
celebrates productivity for its own sake.
