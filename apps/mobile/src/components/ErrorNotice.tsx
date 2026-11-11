import { Button, Text, useTheme } from '@do/design';
import { View } from 'react-native';

export interface ErrorNoticeProps {
  readonly title?: string;
  readonly message: string;
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
}

export function ErrorNotice({ title = 'Something went wrong', message, onRetry, retryLabel = 'try again' }: ErrorNoticeProps) {
  const theme = useTheme();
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
