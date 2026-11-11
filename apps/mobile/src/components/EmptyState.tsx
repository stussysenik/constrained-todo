import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Text, useTheme } from '@do/design';
import { Heatmap } from './Heatmap';
import type { DayBucket } from '@do/domain';

export interface EmptyStateProps {
  readonly title?: string;
  readonly caption?: string;
  readonly heatmap?: readonly DayBucket[];
}

/**
 * The reward state from the original product: completion, not a nudge.
 *
 * It anchors below the stats instead of centring in whatever height is left.
 * That one decision keeps the headline at the same eye level when the keyboard
 * opens, when the undo bar appears and when the list above it changes length.
 */
export function EmptyState({
  title = 'all tasks completed',
  caption = 'time to relax',
  heatmap,
}: EmptyStateProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : 6);
  const duration = reducedMotion ? theme.motion.duration.instant : theme.motion.duration.fast;

  useEffect(() => {
    opacity.value = withTiming(1, { duration });
    translateY.value = withTiming(0, { duration });
  }, [duration, opacity, translateY]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'flex-start',
          paddingHorizontal: theme.layout.gutter,
          paddingTop: theme.space[8],
          gap: theme.space[2],
        },
        animated,
      ]}
    >
      <Text
        variant="glyph"
        tone="textSubtle"
        style={{ marginBottom: theme.space[2] }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        ✓
      </Text>
      <Text variant="statement" align="center" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" tone="textMuted" align="center">
        {caption}
      </Text>
      {heatmap && heatmap.length > 0 ? (
        <View style={{ width: '100%', marginTop: theme.space[8] }}>
          <Heatmap data={heatmap} />
        </View>
      ) : null}
    </Animated.View>
  );
}
