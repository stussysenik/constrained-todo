import { Pressable, View } from 'react-native';
import {
  Button,
  focusRing,
  interactionOpacity,
  readInteractionState,
  Text,
  useTheme,
} from '@do/design';

export interface ErrorNoticeProps {
  readonly title?: string;
  readonly message: string;
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
  /** A one-line notice that keeps the last good content on screen. */
  readonly inline?: boolean;
}

export function ErrorNotice({
  title = 'something went wrong',
  message,
  onRetry,
  retryLabel = 'try again',
  inline = false,
}: ErrorNoticeProps) {
  const theme = useTheme();

  if (inline) {
    return (
      <View
        accessibilityRole="alert"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.space[3],
          paddingLeft: theme.layout.gutter,
          paddingRight: theme.space[2],
          borderBottomWidth: theme.layout.hairline,
          borderBottomColor: theme.colors.border,
        }}
      >
        <Text variant="caption" tone="textMuted" style={{ flex: 1 }} numberOfLines={2}>
          {message}
        </Text>
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={retryLabel}
            onPress={onRetry}
            style={(state) => {
              const { pressed, hovered, focused } = readInteractionState(state);
              return [
                {
                  minWidth: theme.layout.controlHeight,
                  height: theme.layout.controlHeight,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: theme.space[2],
                  opacity: interactionOpacity(pressed, hovered),
                },
                focusRing(theme, focused),
              ];
            }}
          >
            <Text variant="micro" uppercase tone="textMuted">
              {retryLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View
      accessibilityRole="alert"
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space[2],
        paddingHorizontal: theme.layout.gutter,
      }}
    >
      <Text variant="title" align="center">
        {title}
      </Text>
      <Text variant="body" tone="textMuted" align="center">
        {message}
      </Text>
      {onRetry ? (
        <View style={{ marginTop: theme.space[4] }}>
          <Button label={retryLabel} variant="outline" size="sm" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}
