import { useEffect, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { getAgentCatalog, type AgentSessionSnapshot } from '@do/state';
import { Button, Hairline, Text, useTheme } from '@do/design';
import { AppHeader, IconButton, Wordmark } from '../components/AppHeader';
import { Screen } from '../components/Screen';
import { useApp } from '../providers/AppProvider';

/**
 * The AX surface, in the app: the same JSON an agent would read, live. Open it
 * from Settings → Data → inspector, or navigate to /inspector in the web build.
 */
export default function InspectorScreen() {
  const theme = useTheme();
  const { agent } = useApp();
  const [session, setSession] = useState<AgentSessionSnapshot>(() => agent.getSessionState());
  const [copied, setCopied] = useState(false);

  useEffect(() => agent.subscribe(setSession), [agent]);

  if (!__DEV__) return <Redirect href="/" />;

  const catalog = getAgentCatalog();
  const payload = JSON.stringify({ catalog, session }, null, 2);

  const copy = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <Screen>
      <AppHeader
        left={<Wordmark label="inspector" />}
        right={<IconButton name="close" label="Close inspector" onPress={() => router.back()} />}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: theme.space[8] }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: theme.layout.gutter, gap: theme.space[4] }}>
          <Text variant="caption" tone="textMuted">
            Live state of every machine, plus the static catalog. This is the same shape an agent endpoint would
            return.
          </Text>

          <View style={{ gap: theme.space[2] }}>
            {catalog.machines.map((machine) => {
              const record = session.machines[machine.id];
              return (
                <View key={machine.id} style={{ gap: 2 }}>
                  <View style={{ flexDirection: 'row', gap: theme.space[2], alignItems: 'baseline' }}>
                    <Text variant="label" style={{ width: 92 }}>
                      {machine.id}
                    </Text>
                    <Text variant="caption" tone={record ? 'text' : 'textSubtle'}>
                      {record?.state ?? 'not running'}
                    </Text>
                  </View>
                  <Text variant="caption" tone="textSubtle" numberOfLines={1}>
                    {machine.states.join(' · ')}
                  </Text>
                </View>
              );
            })}
          </View>

          <Hairline />

          <View style={{ flexDirection: 'row', gap: theme.space[2], alignItems: 'center' }}>
            <Button label={copied ? 'copied' : 'copy agent view'} variant="outline" size="sm" onPress={copy} />
            <Text variant="micro" tone="textSubtle" uppercase>
              schema v{catalog.schemaVersion}
            </Text>
          </View>

          {/* Horizontal scroll keeps JSON lines intact: a wrapped payload is
              unreadable precisely for the reader this screen exists for. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Text
              selectable
              style={{
                fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
                fontSize: 11,
                lineHeight: 16,
                color: theme.colors.textMuted,
              }}
            >
              {payload}
            </Text>
          </ScrollView>
        </View>
      </ScrollView>
    </Screen>
  );
}
