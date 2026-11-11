import { View } from 'react-native';
import { Link } from 'expo-router';
import { Text, useTheme } from '@do/design';

export default function NotFoundScreen() {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.canvas,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space[3],
      }}
    >
      <Text variant="statement">nothing here.</Text>
      <Link href="/" style={{ color: theme.colors.textMuted, fontSize: theme.type.body.fontSize }}>
        back to your five tasks
      </Link>
    </View>
  );
}
