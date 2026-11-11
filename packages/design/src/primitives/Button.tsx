import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { space } from '../tokens';
import { focusRing, interactionOpacity, readInteractionState } from '../interaction';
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
export function Button({
  label,
  variant = 'solid',
  size = 'md',
  icon,
  style,
  disabled,
  accessibilityState,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  // A small label does not mean a small target: both sizes cover 44pt.
  const height = theme.layout.controlHeight;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled), ...accessibilityState }}
      aria-checked={accessibilityState?.checked}
      aria-disabled={Boolean(disabled)}
      disabled={disabled}
      style={(state) => {
        const { pressed, hovered, focused } = readInteractionState(state);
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
          opacity: disabled ? 0.35 : interactionOpacity(pressed, hovered),
        };
        return [base, focusRing(theme, focused), style];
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
