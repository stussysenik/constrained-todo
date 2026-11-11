import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@do/design';

export interface ScreenProps {
  children: ReactNode;
  /** Pinned above the safe area, outside the scrolling region. */
  footer?: ReactNode;
  /** Centred column for tablets and the web build. */
  maxWidth?: number;
}

/**
 * Page frame: one background, one reading column, one place for a pinned
 * footer. Every screen inherits its calm from this component.
 */
export function Screen({ children, footer, maxWidth }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const width = maxWidth ?? theme.layout.contentMaxWidth;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.canvas }}>
      <View
        style={{
          flex: 1,
          width: '100%',
          maxWidth: width,
          alignSelf: 'center',
          // Web has no safe-area inset; keep the same optical margin.
          paddingTop: Math.max(insets.top, theme.space[4]),
        }}
      >
        {children}
      </View>
      {footer ? (
        <View
          style={{
            width: '100%',
            backgroundColor: theme.colors.canvas,
            paddingBottom: Math.max(insets.bottom, theme.space[3]),
          }}
        >
          <View style={{ width: '100%', maxWidth: width, alignSelf: 'center' }}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}
