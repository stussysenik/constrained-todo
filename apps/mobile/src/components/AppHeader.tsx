import type { ReactNode } from 'react';
import { Pressable, View, type PressableStateCallbackType, type ViewStyle } from 'react-native';
import { Hairline, Icon, Text, useTheme, type IconName } from '@do/design';

export function AppHeader({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        height: 52,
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
      hitSlop={8}
      style={(state) => {
        const { pressed, hovered, focused } = state as PressableStateCallbackType & {
          hovered?: boolean;
          focused?: boolean;
        };
        const base: ViewStyle = {
          width: theme.layout.controlHeight,
          height: theme.layout.controlHeight,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: theme.radii.full,
          opacity: pressed ? 0.55 : hovered ? 0.75 : 1,
          backgroundColor: pressed ? theme.colors.surface : 'transparent',
        };
        const focus: ViewStyle = focused
          ? { outlineColor: theme.colors.focus, outlineWidth: 2, outlineOffset: 2, outlineStyle: 'solid' }
          : { outlineWidth: 0 };
        return [base, focus];
      }}
    >
      <Icon name={name} size={22} tone={tone} />
    </Pressable>
  );
}

export function HeaderDivider() {
  return <Hairline />;
}
