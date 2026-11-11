import { View } from 'react-native';
import { Stat, useTheme } from '@do/design';

export interface StatPairProps {
  readonly left: { value: number | string; label: string };
  readonly right: { value: number | string; label: string };
}

/** The opening composition of every screen in the product. */
export function StatPair({ left, right }: StatPairProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'center',
        gap: theme.space[8],
      }}
    >
      <Stat value={left.value} label={left.label} />
      <Stat value={right.value} label={right.label} />
    </View>
  );
}
