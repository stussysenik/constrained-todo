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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAccent(value: unknown): value is AccentKey {
  return typeof value === 'string' && Object.hasOwn(ACCENTS, value);
}

function sanitize(value: unknown): Preferences {
  const record = isRecord(value) ? value : {};
  const appearance =
    record.appearance === 'light' || record.appearance === 'dark' || record.appearance === 'system'
      ? record.appearance
      : DEFAULT_PREFERENCES.appearance;
  const accent = isAccent(record.accent) ? record.accent : DEFAULT_PREFERENCES.accent;
  return {
    appearance,
    haptics: typeof record.haptics === 'boolean' ? record.haptics : DEFAULT_PREFERENCES.haptics,
    onboarded:
      typeof record.onboarded === 'boolean' ? record.onboarded : DEFAULT_PREFERENCES.onboarded,
    accent,
  };
}

export async function loadPreferences(): Promise<Preferences> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return sanitize(JSON.parse(raw));
  } catch (error) {
    // Preferences are cosmetic: fall back to defaults, but leave a trace.
    console.warn('[do] could not read preferences', error);
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(preferences: Preferences): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(preferences));
  } catch (error) {
    console.warn('[do] could not save preferences', error);
  }
}
