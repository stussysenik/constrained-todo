import { View, type ViewProps } from 'react-native';
import { useTheme } from '../ThemeProvider';
import type { ColorRole } from '../theme';

export interface HairlineProps extends ViewProps {
  readonly vertical?: boolean;
  readonly tone?: ColorRole;
}

/** The only divider in the system: one physical pixel, never a shadow. */
export function Hairline({ vertical, tone = 'border', style, ...rest }: HairlineProps) {
  const theme = useTheme();
  const thickness = theme.layout.hairline;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          backgroundColor: theme.colors[tone],
          ...(vertical ? { width: thickness, alignSelf: 'stretch' } : { height: thickness, alignSelf: 'stretch' }),
        },
        style,
      ]}
      {...rest}
    />
  );
}
