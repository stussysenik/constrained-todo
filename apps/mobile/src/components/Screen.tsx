import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View } from 'react-native';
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
 * The keyboard is part of the page frame, not an overlay. The footer rises with
 * it and the reading column keeps the same top edge, so the eye never has to
 * re-find the line it was on.
 */
function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setVisible(true));
    const hide = Keyboard.addListener(hideEvent, () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return visible;
}

/**
 * Page frame: one background, one reading column, one place for a pinned
 * footer. Every screen inherits its calm from this component.
 */
export function Screen({ children, footer, maxWidth }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const width = maxWidth ?? theme.layout.contentMaxWidth;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: theme.colors.canvas }}
    >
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
            // The keyboard already covers the home-indicator area; adding the
            // inset on top would leave a visible shelf above the keys.
            paddingBottom: keyboardVisible
              ? theme.space[3]
              : Math.max(insets.bottom, theme.space[3]),
          }}
        >
          <View style={{ width: '100%', maxWidth: width, alignSelf: 'center' }}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
