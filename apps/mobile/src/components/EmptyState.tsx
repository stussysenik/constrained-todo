import { Text, useTheme } from '@do/design';
import { View } from 'react-native';
import { Heatmap } from './Heatmap';
import type { DayBucket } from '@do/domain';

export interface EmptyStateProps {
  readonly title?: string;
  readonly caption?: string;
  readonly heatmap?: readonly DayBucket[];
}

/** The reward state from the original product: completion, not a nudge. */
export function EmptyState({
  title = 'all tasks completed',
  caption = 'time to relax',
  heatmap,
}: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.layout.gutter,
        gap: theme.space[2],
      }}
    >
      <Text variant="statement" tone="textSubtle" weight="300" style={{ fontSize: 64, lineHeight: 70, marginBottom: theme.space[2] }}>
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
    </View>
  );
}
