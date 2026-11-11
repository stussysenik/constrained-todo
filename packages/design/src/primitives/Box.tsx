import { View, type ViewProps, type ViewStyle } from 'react-native';
import { space, type RadiusKey, type SpaceStep } from '../tokens';
import { useTheme } from '../ThemeProvider';
import type { ColorRole } from '../theme';

/**
 * The atomic layer: a Tachyons-style Box where every value is a token step.
 * There are no raw numbers in call sites, so spacing cannot drift.
 */
export interface BoxProps extends ViewProps {
  readonly p?: SpaceStep;
  readonly px?: SpaceStep;
  readonly py?: SpaceStep;
  readonly pt?: SpaceStep;
  readonly pb?: SpaceStep;
  readonly gap?: SpaceStep;
  readonly row?: boolean;
  readonly center?: boolean;
  readonly justify?: ViewStyle['justifyContent'];
  readonly items?: ViewStyle['alignItems'];
  readonly bg?: ColorRole;
  readonly borderTop?: boolean;
  readonly borderBottom?: boolean;
  readonly borderColor?: ColorRole;
  readonly radius?: RadiusKey;
  readonly flex?: number;
}

export function Box({
  p,
  px,
  py,
  pt,
  pb,
  gap,
  row,
  center,
  justify,
  items,
  bg,
  borderTop,
  borderBottom,
  borderColor,
  radius,
  flex,
  style,
  ...rest
}: BoxProps) {
  const theme = useTheme();
  const hairline = theme.layout.hairline;

  const atom: ViewStyle = {
    flexDirection: row ? 'row' : undefined,
    alignItems: center ? 'center' : items,
    justifyContent: center ? 'center' : justify,
    gap: gap === undefined ? undefined : space(gap),
    padding: p === undefined ? undefined : space(p),
    paddingHorizontal: px === undefined ? undefined : space(px),
    paddingVertical: py === undefined ? undefined : space(py),
    paddingTop: pt === undefined ? undefined : space(pt),
    paddingBottom: pb === undefined ? undefined : space(pb),
    backgroundColor: bg ? theme.colors[bg] : undefined,
    borderTopWidth: borderTop ? hairline : undefined,
    borderBottomWidth: borderBottom ? hairline : undefined,
    borderColor: theme.colors[borderColor ?? 'border'],
    borderRadius: radius ? theme.radii[radius] : undefined,
    flex,
  };

  return <View style={[atom, style]} {...rest} />;
}
