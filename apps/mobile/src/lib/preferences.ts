import AsyncStorage from '@react-native-async-storage/async-storage';

/** User preferences live outside the task store: they are device state. */
export type AppearancePreference = 'system' | 'light' | 'dark';

/**
 * The theme is a design primitive: one accent, or none at all. The default is
 * pure ink; the other entries prove the product is re-skinnable without
 * touching a component.
 */
export const ACCENTS = {
  ink: null,
  cobalt: '#2447d8',
  moss: '#3f5b3a',
  clay: '#8a4a2f',
} as const;

export type AccentKey = keyof typeof ACCENTS;

export interface Preferences {
  readonly appearance: AppearancePreference;
  readonly haptics: boolean;
  readonly onboarded: boolean;
  readonly accent: AccentKey;
}

export const DEFAULT_PREFERENCES: Preferences = {
  appearance: 'system',
  haptics: true,
  onboarded: false,
  accent: 'ink',
};

const KEY = 'do.preferences.v1';

function sanitize(value: Partial<Preferences> | null | undefined): Preferences {
  const appearance =
    value?.appearance === 'light' || value?.appearance === 'dark' || value?.appearance === 'system'
      ? value.appearance
      : DEFAULT_PREFERENCES.appearance;
  const accent =
    value?.accent && value.accent in ACCENTS ? value.accent : DEFAULT_PREFERENCES.accent;
  return {
    appearance,
    haptics: typeof value?.haptics === 'boolean' ? value.haptics : DEFAULT_PREFERENCES.haptics,
    onboarded: typeof value?.onboarded === 'boolean' ? value.onboarded : DEFAULT_PREFERENCES.onboarded,
    accent,
  };
}

export async function loadPreferences(): Promise<Preferences> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return sanitize(JSON.parse(raw) as Partial<Preferences>);
  } catch (error) {
    // Preferences are cosmetic: fall back to defaults, but leave a trace.
    console.warn('[do] Could not read preferences', error);
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(preferences: Preferences): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(preferences));
  } catch (error) {
    console.warn('[do] Could not save preferences', error);
  }
}
