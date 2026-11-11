import {
  LAYOUT,
  MOTION,
  NEUTRALS,
  RADII,
  SPACING_STEPS,
  TYPE,
  type RadiusKey,
  type TypeVariant,
} from './tokens';

/**
 * A theme is a *semantic role map*. Components ask for `textMuted`, never for
 * "the sixth grey": that is what makes the whole product re-skinnable from one
 * object without touching a single component.
 */

export type Appearance = 'light' | 'dark';

export interface ThemeColors {
  /** Page background. */
  canvas: string;
  /** Content surfaces sitting on the canvas. */
  surface: string;
  /** Inverted surfaces (snackbars, primary actions). */
  inverse: string;
  /** Text on inverted surfaces. */
  onInverse: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  border: string;
  borderStrong: string;
  /** Focus ring. Monochrome by default, themeable. */
  focus: string;
  /** Defaults to ink. Swap for a single accent to restyle the product. */
  accent: string;
  onAccent: string;
  /** Destructive affordance. Monochrome by default. */
  critical: string;
}

export interface Theme {
  readonly appearance: Appearance;
  readonly colors: ThemeColors;
  readonly space: typeof SPACING_STEPS;
  readonly radii: typeof RADII;
  readonly type: typeof TYPE;
  readonly motion: typeof MOTION;
  readonly layout: typeof LAYOUT;
}

export interface ThemeOptions {
  readonly appearance?: Appearance;
  /** One accent for the whole product. Omit for pure black and white. */
  readonly accent?: string;
  readonly onAccent?: string;
  /** Fully custom neutral ramp, e.g. a warm paper theme. */
  readonly neutrals?: readonly string[];
}

function colorsFor(appearance: Appearance, options: ThemeOptions): ThemeColors {
  const ramp = options.neutrals ?? NEUTRALS[appearance];
  const step = (index: number) => ramp[index] ?? ramp[0] ?? '#000000';
  const text = step(11);
  const accent = options.accent ?? text;

  if (appearance === 'light') {
    return {
      canvas: step(0),
      surface: '#ffffff',
      inverse: text,
      onInverse: step(0),
      text,
      textMuted: step(10),
      textSubtle: step(8),
      border: step(5),
      borderStrong: step(7),
      focus: text,
      accent,
      onAccent: options.onAccent ?? '#ffffff',
      critical: step(11),
    };
  }

  return {
    canvas: step(0),
    surface: step(2),
    inverse: '#ffffff',
    onInverse: '#000000',
    text: step(11),
    textMuted: step(10),
    textSubtle: step(9),
    border: step(5),
    borderStrong: step(7),
    focus: step(11),
    accent,
    onAccent: options.onAccent ?? '#000000',
    critical: step(11),
  };
}

export function createTheme(options: ThemeOptions = {}): Theme {
  const appearance = options.appearance ?? 'light';
  return {
    appearance,
    colors: colorsFor(appearance, options),
    space: SPACING_STEPS,
    radii: RADII,
    type: TYPE,
    motion: MOTION,
    layout: LAYOUT,
  };
}

export const lightTheme = createTheme({ appearance: 'light' });
export const darkTheme = createTheme({ appearance: 'dark' });

export function themeFor(scheme: 'light' | 'dark' | null | undefined): Theme {
  return scheme === 'dark' ? darkTheme : lightTheme;
}

export type ColorRole = keyof ThemeColors;
export type TypeRole = TypeVariant;
export type RadiusRole = RadiusKey;

/** JSON-safe theme description, for design tooling and agents. */
export function serializeTheme(theme: Theme): Record<string, unknown> {
  return {
    appearance: theme.appearance,
    colors: theme.colors,
    spacing: theme.space,
    radii: theme.radii,
    type: theme.type,
    motion: theme.motion,
    layout: theme.layout,
  };
}
