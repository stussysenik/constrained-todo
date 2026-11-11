import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@do/design';

/**
 * Holds the shape of the list while the first local read settles. It is not a
 * spinner: a spinner replaces the list's geometry, then the real rows replace
 * the spinner, and the page jumps twice.
 */
export function TaskListSkeleton() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      pulse.value = 0.5;
      return;
    }
    pulse.value = withRepeat(
      withTiming(1, { duration: theme.motion.duration.slow }),
      -1,
      true,
    );
  }, [pulse, reducedMotion, theme.motion.duration.slow]);

  const animated = useAnimatedStyle(() => ({
    opacity: 0.45 + pulse.value * 0.35,
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading tasks"
      style={[
        {
          paddingHorizontal: theme.layout.gutter,
          paddingTop: theme.space[2],
        },
        animated,
      ]}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <View
          key={index}
          style={{
            height: theme.layout.taskRowHeight,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.space[4],
            borderBottomWidth: theme.layout.hairline,
            borderBottomColor: theme.colors.border,
          }}
        >
          <View
            style={{
              width: theme.layout.checkboxSize,
              height: theme.layout.checkboxSize,
              borderRadius: theme.radii.full,
              borderWidth: theme.layout.hairline,
              borderColor: theme.colors.borderStrong,
            }}
          />
          <View
            style={{
              height: theme.space[3],
              width: `${62 - index * 6}%`,
              borderRadius: theme.radii.full,
              backgroundColor: theme.colors.border,
            }}
          />
        </View>
      ))}
    </Animated.View>
  );
}
