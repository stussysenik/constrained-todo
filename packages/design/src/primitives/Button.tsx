import type { ReactNode } from 'react';
import {
  Pressable,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { space } from '../tokens';
import { useTheme } from '../ThemeProvider';
import { Text } from './Text';

export type ButtonVariant = 'solid' | 'outline' | 'quiet';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  readonly label: string;
  readonly variant?: ButtonVariant;
  readonly size?: 'sm' | 'md';
  readonly icon?: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * Default, hover, pressed, focus and disabled are resolved in one place. On
 * web the focus ring is a real outline so keyboard users get parity with touch.
 */
export function Button({ label, variant = 'solid', size = 'md', icon, style, disabled, ...rest }: ButtonProps) {
  const theme = useTheme();
  const height = size === 'sm' ? 36 : theme.layout.controlHeight;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      hitSlop={6}
      style={(state) => {
        // react-native-web adds hovered/focused to the state object.
        const { pressed, hovered, focused } = state as PressableStateCallbackType & {
          hovered?: boolean;
          focused?: boolean;
        };
        const base: ViewStyle = {
          height,
          minWidth: height,
          paddingHorizontal: space(4),
          borderRadius: theme.radii.full,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space(1),
          borderWidth: variant === 'solid' ? 0 : theme.layout.hairline,
          borderColor: variant === 'quiet' ? 'transparent' : theme.colors.borderStrong,
          backgroundColor:
            variant === 'solid' ? theme.colors.inverse : theme.colors.canvas,
          opacity: disabled ? 0.35 : pressed ? 0.72 : hovered && variant === 'quiet' ? 0.6 : 1,
        };
        const focusRing: ViewStyle = focused
          ? { outlineColor: theme.colors.focus, outlineWidth: 2, outlineOffset: 2, outlineStyle: 'solid' }
          : { outlineWidth: 0 };
        return [base, focusRing, style];
      }}
      {...rest}
    >
      {icon}
      <Text
        variant={size === 'sm' ? 'label' : 'body'}
        weight="500"
        tone={variant === 'solid' ? 'onInverse' : 'text'}
      >
        {label}
      </Text>
    </Pressable>
  );
}
