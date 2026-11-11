import type { ViewStyle } from 'react-native';
import type { Theme } from './theme';

/**
 * Interaction is a system, not a per-component decision. These helpers keep
 * press, hover and focus feedback identical everywhere, including the web
 * focus ring, so a new control inherits the contract instead of approximating
 * it. The 44pt target itself lives in `LAYOUT.controlHeight`.
 */

export interface InteractionState {
  readonly pressed: boolean;
  readonly hovered: boolean;
  readonly focused: boolean;
}

/**
 * react-native-web extends Pressable's state object with `hovered` and
 * `focused`; native does not. Reading the object defensively keeps both
 * platforms on one code path without casting a lie.
 */
export function readInteractionState(state: unknown): InteractionState {
  if (!state || typeof state !== 'object') return { pressed: false, hovered: false, focused: false };
  const record = state as Record<string, unknown>;
  return {
    pressed: record.pressed === true,
    hovered: record.hovered === true,
    focused: record.focused === true,
  };
}

export function focusRing(theme: Theme, focused: boolean): ViewStyle {
  return focused
    ? {
        outlineColor: theme.colors.focus,
        outlineWidth: theme.layout.focusRingWidth,
        outlineOffset: theme.layout.focusRingOffset,
        outlineStyle: 'solid',
      }
    : { outlineWidth: 0 };
}

export function interactionOpacity(pressed: boolean, hovered = false): number {
  if (pressed) return 0.55;
  return hovered ? 0.72 : 1;
}
