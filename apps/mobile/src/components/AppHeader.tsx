import type { ReactNode } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';
import {
  focusRing,
  Hairline,
  Icon,
  interactionOpacity,
  readInteractionState,
  Text,
  useTheme,
  type IconName,
} from '@do/design';

export function AppHeader({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        height: theme.layout.headerHeight,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: theme.layout.gutter,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space[2] }}>{left}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space[1] }}>{right}</View>
    </View>
  );
}

export function Wordmark({ label = 'do' }: { label?: string }) {
  return (
    <Text variant="micro" uppercase tone="textMuted">
      {label}
    </Text>
  );
}

export interface IconButtonProps {
  readonly name: IconName;
  /** Required: icon-only controls must be announced. */
  readonly label: string;
  readonly onPress: () => void;
  readonly tone?: 'text' | 'textMuted';
}

export function IconButton({ name, label, onPress, tone = 'textMuted' }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={(state) => {
        const { pressed, hovered, focused } = readInteractionState(state);
        const base: ViewStyle = {
          width: theme.layout.controlHeight,
          height: theme.layout.controlHeight,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: theme.radii.full,
          opacity: interactionOpacity(pressed, hovered),
          backgroundColor: pressed ? theme.colors.surface : 'transparent',
        };
        return [base, focusRing(theme, focused)];
      }}
    >
      <Icon name={name} size={theme.layout.iconSize} tone={tone} />
    </Pressable>
  );
}

export function HeaderDivider() {
  return <Hairline />;
}
