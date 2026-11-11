import { View } from 'react-native';
import { Text } from './Text';
import { space } from '../tokens';

export interface StatProps {
  readonly value: number | string;
  readonly label: string;
  readonly tone?: 'text' | 'inverse';
}

/**
 * The signature composition of the product: a numeral at display scale with a
 * quiet label beneath. Two of these open every screen.
 */
export function Stat({ value, label, tone = 'text' }: StatProps) {
  return (
    <View style={{ alignItems: 'center', minWidth: 96 }} accessibilityRole="text" accessibilityLabel={`${value} ${label}`}>
      <Text variant="numeral" tone={tone} tabular accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {value}
      </Text>
      <Text variant="body" tone={tone === 'inverse' ? 'onInverse' : 'textMuted'} style={{ marginTop: space(1) }}>
        {label}
      </Text>
    </View>
  );
}
