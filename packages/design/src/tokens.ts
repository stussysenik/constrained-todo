/**
 * Tokens are the only place numbers live. Components pick from these scales,
 * never from arbitrary values — that is what keeps a black-and-white product
 * looking intentional instead of merely colourless.
 *
 * The spacing scale is a 4pt grid with a 2pt half-step; type sizes follow a
 * near-modular ramp rather than ad-hoc pixel values.
 */

export const SPACING_STEPS = [0, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96] as const;
export type SpaceStep = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** Returns points for a step; useful for imperative math (gestures, layout). */
export function space(step: SpaceStep): number {
  return SPACING_STEPS[step] ?? 0;
}

export const RADII = {
  none: 0,
  xs: 2,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 20,
  full: 999,
} as const;
export type RadiusKey = keyof typeof RADII;

export interface TypeToken {
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly letterSpacing: number;
  readonly weight: '300' | '400' | '500' | '600';
}

export const TYPE = {
  micro: { fontSize: 11, lineHeight: 14, letterSpacing: 0.7, weight: '500' },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0.2, weight: '400' },
  label: { fontSize: 13, lineHeight: 18, letterSpacing: 0.1, weight: '500' },
  body: { fontSize: 15, lineHeight: 21, letterSpacing: 0, weight: '400' },
  /** Task titles and primary reading text. */
  title: { fontSize: 17, lineHeight: 24, letterSpacing: -0.2, weight: '500' },
  heading: { fontSize: 22, lineHeight: 28, letterSpacing: -0.4, weight: '500' },
  /** Empty-state statements ("all tasks completed"). */
  statement: { fontSize: 26, lineHeight: 32, letterSpacing: -0.6, weight: '400' },
  /** The oversized numerals that open every screen. */
  numeral: { fontSize: 56, lineHeight: 60, letterSpacing: -2.8, weight: '500' },
  /** The single decorative mark in the empty state. */
  glyph: { fontSize: 64, lineHeight: 70, letterSpacing: -3.2, weight: '300' },
} as const satisfies Record<string, TypeToken>;

export type TypeVariant = keyof typeof TYPE;

export const MOTION = {
  duration: {
    instant: 0,
    fast: 120,
    base: 200,
    slow: 320,
    deliberate: 520,
  },
  /** cubic-bezier control points, shared by Reanimated and CSS. */
  easing: {
    standard: [0.2, 0, 0, 1],
    emphasized: [0.2, 0.8, 0.2, 1],
    exit: [0.4, 0, 1, 1],
  },
  spring: {
    rest: { damping: 26, stiffness: 280, mass: 0.9 },
    commit: { damping: 30, stiffness: 220, mass: 1 },
  },
} as const;

export const LAYOUT = {
  /** Reading width. Wider than this and the calm breaks down. */
  contentMaxWidth: 560,
  gutter: 24,
  headerHeight: 52,
  taskRowHeight: 60,
  snackbarHeight: 48,
  /** The Apple minimum: every control must cover this square. */
  controlHeight: 44,
  iconSize: 20,
  iconSmall: 16,
  checkboxSize: 22,
  checkboxStroke: 1.5,
  checkboxIconSize: 14,
  switchWidth: 48,
  switchHeight: 28,
  switchThumb: 20,
  focusRingWidth: 2,
  focusRingOffset: 2,
  hairline: 1,
  heatmapWeeks: 18,
  heatmapGap: 3,
} as const;

/** 12-step neutral ramps, Radix-shaped but anchored on true black for dark. */
export const NEUTRALS = {
  light: [
    '#fcfcfc',
    '#f8f8f8',
    '#f1f1f1',
    '#e9e9e9',
    '#e1e1e1',
    '#d9d9d9',
    '#cecece',
    '#bbbbbb',
    '#8d8d8d',
    '#838383',
    '#646464',
    '#1c1c1c',
  ],
  dark: [
    '#000000',
    '#0a0a0a',
    '#111111',
    '#171717',
    '#1f1f1f',
    '#272727',
    '#363636',
    '#4d4d4d',
    '#6a6a6a',
    '#8f8f8f',
    '#b4b4b4',
    '#f2f2f2',
  ],
} as const;

export type NeutralStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export function neutral(step: NeutralStep, appearance: 'light' | 'dark' = 'light'): string {
  return NEUTRALS[appearance][step - 1] ?? NEUTRALS[appearance][0];
}

/** Opacity ramp for data marks, so a heatmap reads without introducing colour. */
export const MARK_OPACITY = [0.1, 0.28, 0.5, 0.72, 1] as const;

export function markOpacity(count: number): number {
  return MARK_OPACITY[Math.min(Math.max(count, 0), MARK_OPACITY.length - 1)] ?? 0;
}
