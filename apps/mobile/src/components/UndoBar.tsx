import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Undoable } from '@do/state';
import { Icon, Text, useTheme } from '@do/design';

export interface UndoBarProps {
  readonly item: Undoable | null;
  readonly error: string | null;
  readonly onUndo: () => void;
  readonly onDismiss: () => void;
}

/**
 * A single, reversible consequence. Inverted ink, no colour, no modal: the
 * release happened, here is the way back, and it closes itself.
 *
 * The fade is a shared-value timing rather than a layout animation: layout
 * entering/exiting does not run reliably on react-native-web, and an invisible
 * but focusable snackbar is worse than no animation at all.
 */
export function UndoBar({ item, error, onUndo, onDismiss }: UndoBarProps) {
  const theme = useTheme();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(8);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: theme.motion.duration.fast });
    translateY.value = withTiming(0, { duration: theme.motion.duration.fast });
  }, [opacity, theme.motion.duration.fast, translateY]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!item && !error) return null;

  return (
    <Animated.View
      style={[
        {
          marginHorizontal: theme.layout.gutter,
          marginBottom: theme.space[3],
          minHeight: 48,
          borderRadius: theme.radii.lg,
          backgroundColor: theme.colors.inverse,
          paddingHorizontal: theme.space[4],
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.space[3],
        },
        animated,
      ]}
      accessibilityLiveRegion="polite"
    >
      <Icon name="check" size={14} tone="onInverse" />
      <View style={{ flex: 1 }}>
        <Text variant="caption" tone="onInverse" numberOfLines={1}>
          {error ?? (item?.resolution === 'done' ? 'completed' : 'let go')}
          {error ? '' : ` · ${item?.task.title ?? ''}`}
        </Text>
      </View>
      {error ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onDismiss} hitSlop={10}>
          <Icon name="close" size={16} tone="onInverse" />
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={onUndo} hitSlop={10}>
          <Text variant="micro" uppercase tone="onInverse">
            undo
          </Text>
        </Pressable>
      )}
    </Animated.View>
  );
}
