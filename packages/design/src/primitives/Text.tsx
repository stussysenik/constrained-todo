import { Platform, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import type { TypeVariant } from '../tokens';
import { useTheme } from '../ThemeProvider';
import type { ColorRole } from '../theme';

export interface TextProps extends RNTextProps {
  readonly variant?: TypeVariant;
  readonly tone?: ColorRole;
  /** Override the token weight only when the design demands it. */
  readonly weight?: '300' | '400' | '500' | '600';
  /** Aligns digits in counters and stats. */
  readonly tabular?: boolean;
  readonly align?: TextStyle['textAlign'];
  readonly uppercase?: boolean;
}

const WEB_FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const NATIVE_FONT = Platform.select({ ios: 'Helvetica Neue', android: 'sans-serif', default: undefined });

export function Text({
  variant = 'body',
  tone = 'text',
  weight,
  tabular,
  align,
  uppercase,
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const token = theme.type[variant];

  return (
    <RNText
      allowFontScaling
      style={[
        {
          fontFamily: NATIVE_FONT ?? WEB_FONT,
          fontSize: token.fontSize,
          lineHeight: token.lineHeight,
          letterSpacing: token.letterSpacing,
          fontWeight: weight ?? token.weight,
          color: theme.colors[tone],
          textAlign: align,
          fontVariant: tabular ? ['tabular-nums'] : undefined,
          textTransform: uppercase ? 'uppercase' : undefined,
        } satisfies TextStyle,
        style,
      ]}
      {...rest}
    />
  );
}
