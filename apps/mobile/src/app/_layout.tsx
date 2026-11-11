import 'react-native-gesture-handler';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text, useTheme } from '@do/design';
import { ErrorNotice } from '../components/ErrorNotice';
import { Screen } from '../components/Screen';
import { AppProvider, useApp } from '../providers/AppProvider';

/**
 * The navigation gate. Hydration is a screen, not a boolean sprinkled through
 * every route: no screen below can call `useRepository()` before it exists,
 * including a deep link to /history on a cold start.
 */
function AppGate() {
  const { appSnapshot, sendApp } = useApp();
  const theme = useTheme();
  const value = appSnapshot.value;

  if (value === 'loading') {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.space[2] }}>
          <Text variant="statement">do</Text>
          <Text variant="caption" tone="textMuted">
            opening your five slots
          </Text>
        </View>
      </Screen>
    );
  }

  if (value === 'degraded') {
    return (
      <Screen>
        <ErrorNotice
          title="could not open your tasks"
          message={appSnapshot.context.error ?? 'the local store is unavailable.'}
          onRetry={() => sendApp({ type: 'RETRY' })}
        />
      </Screen>
    );
  }

  return (
    <>
      <StatusBar style={theme.appearance === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.canvas },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="history" />
        <Stack.Screen name="settings" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="inspector" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <AppGate />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
