import { Pressable, View } from 'react-native';
import { useMachine } from '@xstate/react';
import { onboardingMachine, type OnboardingStep } from '@do/state';
import {
  Button,
  focusRing,
  interactionOpacity,
  readInteractionState,
  Text,
  useTheme,
} from '@do/design';
import { Screen } from './Screen';
import { useAgentPublish } from '../providers/AppProvider';

const COPY: Record<OnboardingStep, { title: string; body: string }> = {
  welcome: {
    title: 'five slots.',
    body: 'A task list with a hard ceiling. The constraint is the product: what deserves your attention today?',
  },
  limit: {
    title: 'five is enough.',
    body: 'When every slot is taken, adding something means deciding what to release. Completion and letting go are both deliberate.',
  },
  firstTask: {
    title: 'start with one.',
    body: 'Capture something you actually intend to finish. The rest can wait until a slot opens.',
  },
};

export function OnboardingFlow({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const [snapshot, send] = useMachine(onboardingMachine, { input: { onFinish: onDone } });
  useAgentPublish('onboarding', snapshot.value);

  const step = snapshot.value as OnboardingStep;
  const copy = COPY[step] ?? COPY.welcome;
  const canGoBack = snapshot.context.visited.length > 1;

  return (
    <Screen
      footer={
        <View
          style={{
            paddingHorizontal: theme.layout.gutter,
            paddingTop: theme.space[4],
            gap: theme.space[4],
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1, alignItems: 'flex-start' }}>
              {canGoBack ? (
                <Button label="back" variant="quiet" size="sm" onPress={() => send({ type: 'BACK' })} />
              ) : null}
            </View>
            <Button
              label={step === 'firstTask' ? 'start' : 'next'}
              onPress={() => (step === 'firstTask' ? send({ type: 'FINISH' }) : send({ type: 'NEXT' }))}
            />
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Introduction progress"
            accessibilityValue={{
              min: 1,
              max: 3,
              now: (['welcome', 'limit', 'firstTask'] as const).indexOf(step) + 1,
            }}
            style={{ flexDirection: 'row', gap: theme.space[1] }}
          >
            {(['welcome', 'limit', 'firstTask'] as const).map((entry) => (
              <View
                key={entry}
                style={{
                  flex: 1,
                  height: theme.space[1],
                  backgroundColor: snapshot.context.visited.includes(entry)
                    ? theme.colors.text
                    : theme.colors.border,
                }}
              />
            ))}
          </View>
        </View>
      }
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: theme.layout.gutter,
          paddingTop: theme.space[4],
        }}
      >
        <Text variant="micro" uppercase tone="textMuted">
          do · {step === 'firstTask' ? '3' : step === 'limit' ? '2' : '1'} of 3
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip introduction"
          onPress={() => send({ type: 'FINISH' })}
          style={(state) => {
            const { pressed, hovered, focused } = readInteractionState(state);
            return [
              {
                minWidth: theme.layout.controlHeight,
                height: theme.layout.controlHeight,
                alignItems: 'flex-end',
                justifyContent: 'center',
                opacity: interactionOpacity(pressed, hovered),
              },
              focusRing(theme, focused),
            ];
          }}
        >
          <Text variant="micro" uppercase tone="textSubtle">
            skip
          </Text>
        </Pressable>
      </View>

      <View
        style={{
          flex: 1,
          paddingHorizontal: theme.layout.gutter,
          justifyContent: 'center',
          gap: theme.space[4],
        }}
      >
        <Text variant="statement" accessibilityRole="header">
          {copy.title}
        </Text>
        <Text variant="body" tone="textMuted" style={{ maxWidth: 400 }}>
          {copy.body}
        </Text>
      </View>
    </Screen>
  );
}
