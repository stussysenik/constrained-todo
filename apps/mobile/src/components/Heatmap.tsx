import type { DayBucket } from '@do/domain';
import { markOpacity, useTheme } from '@do/design';
import { View } from 'react-native';

export interface HeatmapProps {
  readonly data: readonly DayBucket[];
  readonly weeks?: number;
  readonly today?: number;
}

/**
 * The contribution grid: eighteen weeks of outcomes at a glance, rendered in
 * ink only. Completion depth is opacity; an abandonment leaves a hollow mark,
 * because letting go is data too.
 */
export function Heatmap({ data, weeks = 18, today = Date.now() }: HeatmapProps) {
  const theme = useTheme();
  const columns = Array.from({ length: weeks }, (_, index) => data.slice(index * 7, index * 7 + 7));

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Activity over the last ${weeks} weeks`}
      style={{ flexDirection: 'row', gap: theme.layout.heatmapGap, width: '100%' }}
    >
      {columns.map((column, columnIndex) => (
        <View key={columnIndex} style={{ flex: 1, gap: theme.layout.heatmapGap }}>
          {column.map((day) => {
            const future = day.timestamp > today;
            const empty = day.done === 0 && day.abandoned === 0;
            return (
              <View
                key={day.key}
                style={{
                  width: '100%',
                  aspectRatio: 1,
                  borderRadius: theme.radii.xs,
                  backgroundColor: future
                    ? 'transparent'
                    : empty
                      ? theme.colors.border
                      : theme.colors.text,
                  opacity: future ? 0 : empty ? 0.5 : markOpacity(day.done || 1),
                  borderWidth: 0,
                }}
              >
                {day.abandoned > 0 ? (
                  <View
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: theme.radii.xs,
                      borderWidth: theme.layout.hairline,
                      borderColor: theme.colors.textSubtle,
                    }}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
