import { View } from 'react-native';
import { Text } from './Text';
import { useTheme } from '../ThemeProvider';
import type { ColorRole } from '../theme';

export type IconName =
  | 'plus'
  | 'minus'
  | 'check'
  | 'close'
  | 'chevronLeft'
  | 'chevronRight'
  | 'grid'
  | 'sliders';

export interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly tone?: ColorRole;
}

/**
 * No icon library: the icon set is five shapes and they should stay exact.
 * Glyphs carry the curves (check, chevrons); bars carry the geometry (plus,
 * grid, sliders) so the weight matches the hairline grid.
 */
export function Icon({ name, size = 20, tone = 'text' }: IconProps) {
  const theme = useTheme();
  const color = theme.colors[tone];
  const stroke = size >= 24 ? 2 : 1.5;

  if (name === 'check') {
    return (
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        tone={tone}
        style={{ fontSize: size, lineHeight: size, fontWeight: '300' }}
      >
        ✓
      </Text>
    );
  }

  if (name === 'close') {
    return (
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        tone={tone}
        style={{ fontSize: size * 0.92, lineHeight: size, fontWeight: '300' }}
      >
        ×
      </Text>
    );
  }

  if (name === 'chevronLeft' || name === 'chevronRight') {
    return (
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        tone={tone}
        style={{ fontSize: size, lineHeight: size, fontWeight: '300' }}
      >
        {name === 'chevronLeft' ? '‹' : '›'}
      </Text>
    );
  }

  const bar = (style: object) => <View style={[{ position: 'absolute', backgroundColor: color }, style]} />;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {name === 'plus' ? (
        <>
          {bar({ width: size * 0.8, height: stroke, borderRadius: stroke })}
          {bar({ width: stroke, height: size * 0.8, borderRadius: stroke })}
        </>
      ) : null}

      {name === 'minus' ? bar({ width: size * 0.8, height: stroke, borderRadius: stroke }) : null}

      {name === 'grid' ? (
        <View style={{ width: size * 0.8, height: size * 0.8, flexDirection: 'row', flexWrap: 'wrap', gap: size * 0.12 }}>
          {Array.from({ length: 4 }, (_, index) => (
            <View
              key={index}
              style={{
                width: size * 0.32,
                height: size * 0.32,
                borderRadius: size * 0.06,
                borderWidth: stroke * 0.8,
                borderColor: color,
              }}
            />
          ))}
        </View>
      ) : null}

      {name === 'sliders' ? (
        <>
          {bar({ width: size * 0.85, height: stroke, top: size * 0.34 })}
          {bar({ width: size * 0.85, height: stroke, top: size * 0.64 })}
          <View
            style={{
              position: 'absolute',
              width: size * 0.26,
              height: size * 0.26,
              borderRadius: size * 0.13,
              backgroundColor: theme.colors.canvas,
              borderWidth: stroke,
              borderColor: color,
              left: size * 0.12,
              top: size * 0.34 - size * 0.13 + stroke / 2,
            }}
          />
          <View
            style={{
              position: 'absolute',
              width: size * 0.26,
              height: size * 0.26,
              borderRadius: size * 0.13,
              backgroundColor: theme.colors.canvas,
              borderWidth: stroke,
              borderColor: color,
              right: size * 0.12,
              top: size * 0.64 - size * 0.13 + stroke / 2,
            }}
          />
        </>
      ) : null}
    </View>
  );
}
