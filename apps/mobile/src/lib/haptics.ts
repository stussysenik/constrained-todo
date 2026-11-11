import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export type HapticKind = 'select' | 'success' | 'warn';

/**
 * Haptics are feedback, never information: every call is fire-and-forget and
 * silently unavailable on web, where the preference still applies but there is
 * no actuator.
 */
export function haptic(kind: HapticKind, enabled: boolean): void {
  if (!enabled || Platform.OS === 'web') return;
  const fire =
    kind === 'success'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : kind === 'warn'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
        : Haptics.selectionAsync();
  fire.catch(() => undefined);
}
