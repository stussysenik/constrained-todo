import { useEffect } from 'react';
import {
  Pressable,
  View,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { Undoable } from '@do/state';
import {
  focusRing,
  Icon,
  interactionOpacity,
  readInteractionState,
  Text,
  useTheme,
} from '@do/design';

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
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : 8);
  const duration = reducedMotion ? theme.motion.duration.instant : theme.motion.duration.fast;

  useEffect(() => {
    opacity.value = withTiming(1, { duration });
    translateY.value = withTiming(0, { duration });
  }, [duration, opacity, translateY]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!item && !error) return null;

  const actionStyle = (state: PressableStateCallbackType): StyleProp<ViewStyle> => {
    const { pressed, hovered, focused } = readInteractionState(state);
    const target: ViewStyle = {
      minWidth: theme.layout.controlHeight,
      height: theme.layout.controlHeight,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.space[2],
      opacity: interactionOpacity(pressed, hovered),
    };
    return [target, focusRing(theme, focused)];
  };

  return (
    <Animated.View
      style={[
        {
          marginHorizontal: theme.layout.gutter,
          marginBottom: theme.space[3],
          minHeight: theme.layout.snackbarHeight,
          borderRadius: theme.radii.lg,
          backgroundColor: theme.colors.inverse,
          paddingLeft: theme.space[4],
          paddingRight: theme.space[2],
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.space[3],
        },
        animated,
      ]}
      accessibilityLiveRegion="polite"
    >
      <Icon
        name={error ? 'close' : item?.resolution === 'done' ? 'check' : 'minus'}
        size={theme.layout.iconSmall}
        tone="onInverse"
      />
      <View style={{ flex: 1 }}>
        <Text variant="caption" tone="onInverse" numberOfLines={1}>
          {error ?? (item?.resolution === 'done' ? 'completed' : 'let go')}
          {error ? '' : ` · ${item?.task.title ?? ''}`}
        </Text>
      </View>
      {item ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={error ? 'Try undo again' : 'Undo'}
          onPress={onUndo}
          style={actionStyle}
        >
          <Text variant="micro" uppercase tone="onInverse">
            undo
          </Text>
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={onDismiss}
          style={actionStyle}
        >
          <Icon name="close" size={theme.layout.iconSmall} tone="onInverse" />
        </Pressable>
      )}
    </Animated.View>
  );
}
