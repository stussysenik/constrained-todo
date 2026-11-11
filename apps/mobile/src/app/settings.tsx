import { View } from 'react-native';
import { ScrollView } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Button, Hairline, Text, useTheme } from '@do/design';
import { AppHeader, IconButton, Wordmark } from '../components/AppHeader';
import { Screen } from '../components/Screen';
import { Segmented, Toggle } from '../components/Controls';
import { TransferPanel } from '../components/TransferPanel';
import { ACCENTS, type AccentKey, type AppearancePreference } from '../lib/preferences';
import { useApp, useRepository } from '../providers/AppProvider';

const APPEARANCES = [
  { value: 'system' as const, label: 'system' },
  { value: 'light' as const, label: 'light' },
  { value: 'dark' as const, label: 'dark' },
];

const ACCENT_LABELS: Record<AccentKey, string> = {
  ink: 'ink',
  cobalt: 'cobalt',
  moss: 'moss',
  clay: 'clay',
};

export default function SettingsScreen() {
  const theme = useTheme();
  const repo = useRepository();
  const { prefs, setPreferences } = useApp();

  return (
    <Screen>
      <AppHeader
        left={<Wordmark label="settings" />}
        right={<IconButton name="close" label="Close settings" onPress={() => router.back()} />}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: theme.space[8] }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
      >
        <Section title="appearance">
          <Segmented
            options={APPEARANCES}
            value={prefs.appearance}
            onChange={(appearance: AppearancePreference) => setPreferences({ ...prefs, appearance })}
            label="Appearance"
          />
          <Text variant="caption" tone="textMuted">
            The system follows your device. The interface is ink on paper in light, paper on ink in dark.
          </Text>
        </Section>

        <Section title="accent">
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Accent"
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[3] }}
          >
            {(Object.keys(ACCENTS) as AccentKey[]).map((key) => {
              const selected = prefs.accent === key;
              return (
                <Button
                  key={key}
                  label={ACCENT_LABELS[key]}
                  size="sm"
                  variant={selected ? 'solid' : 'outline'}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setPreferences({ ...prefs, accent: key })}
                />
              );
            })}
          </View>
          <Text variant="caption" tone="textMuted">
            The product ships monochrome. One accent is the whole re-skin surface — proof that the theme is a
            primitive, not a stylesheet.
          </Text>
        </Section>

        <Section title="feedback">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="body">haptics</Text>
            <Toggle
              value={prefs.haptics}
              onChange={(haptics) => setPreferences({ ...prefs, haptics })}
              label="Haptics"
            />
          </View>
          <Text variant="caption" tone="textMuted">
            A tick when a swipe arms, a confirmation when a task leaves a slot.
          </Text>
        </Section>

        <Section title="data">
          <TransferPanel repo={repo} />
        </Section>

        <Section title="about">
          <Text variant="body">do — a constrained task manager.</Text>
          <Text variant="caption" tone="textMuted">
            Five active tasks. Completion and conscious release, both recorded. No accounts, no analytics, no
            cloud: the database lives on your device.
          </Text>
          <Text variant="caption" tone="textMuted">
            Built with Expo, TypeScript and XState. Recreated as a design-engineering study; not affiliated with
            the original app.
          </Text>
          <Text variant="micro" tone="textSubtle" uppercase>
            version {Constants.expoConfig?.version ?? '1.0.0'} · {__DEV__ ? 'development' : 'production'}
          </Text>
        </Section>
      </ScrollView>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ paddingTop: theme.space[5] }}>
      <Text
        variant="micro"
        uppercase
        tone="textMuted"
        style={{ paddingHorizontal: theme.layout.gutter, paddingBottom: theme.space[3] }}
      >
        {title}
      </Text>
      <View style={{ paddingHorizontal: theme.layout.gutter, gap: theme.space[3] }}>{children}</View>
      <View style={{ paddingTop: theme.space[5] }}>
        <Hairline />
      </View>
    </View>
  );
}
