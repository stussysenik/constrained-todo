import { useState } from 'react';
import { Keyboard, Pressable, TextInput, View } from 'react-native';
import { useMachine } from '@xstate/react';
import {
  capacityOf,
  TASK_TITLE_MAX_LENGTH,
  validateTitle,
  type Capacity,
  type Task,
} from '@do/domain';
import { captureMachine } from '@do/state';
import {
  Button,
  focusRing,
  Hairline,
  Icon,
  interactionOpacity,
  readInteractionState,
  Text,
  useTheme,
} from '@do/design';
import { haptic } from '../lib/haptics';
import { useAgentPublish, useApp } from '../providers/AppProvider';

export interface CaptureBarProps {
  readonly capacity: Capacity;
  readonly onCreate: (title: string) => Promise<Task>;
  readonly onCreated: (task: Task) => void;
}

/**
 * The composer renders one machine state at a time. It never needs to ask
 * "am I saving?" or "am I full?": those are states, not flags.
 *
 * Focus is the interface here. Opening the composer mounts a focused field
 * (`autoFocus`) instead of racing a timer, and the field's underline grows to
 * 2px without changing layout. Closing always puts the keyboard away.
 */
export function CaptureBar({ capacity, onCreate, onCreated }: CaptureBarProps) {
  const theme = useTheme();
  const { prefs } = useApp();
  const [focused, setFocused] = useState(false);

  const [snapshot, send] = useMachine(captureMachine, {
    input: {
      capacity: capacity ?? capacityOf([]),
      createTask: onCreate,
      onCreated,
      onHaptic: () => haptic('success', prefs.haptics),
    },
  });

  useAgentPublish('capture', snapshot.value, { issue: snapshot.context.issue });

  const close = () => {
    Keyboard.dismiss();
    send({ type: 'CLOSE' });
  };

  const draft = snapshot.context.draft;
  const valid = validateTitle(draft).ok && !capacity.isFull;

  return (
    <View style={{ borderTopWidth: theme.layout.hairline, borderTopColor: theme.colors.border }}>
      {snapshot.value === 'closed' || snapshot.value === 'saving' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a task"
          accessibilityState={{ disabled: snapshot.value === 'saving' }}
          onPress={() => send({ type: 'OPEN', capacity })}
          disabled={snapshot.value === 'saving'}
          style={(state) => {
            const { pressed, hovered, focused: isFocused } = readInteractionState(state);
            return [
              {
                height: theme.layout.taskRowHeight,
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.space[3],
                paddingHorizontal: theme.layout.gutter,
                opacity: interactionOpacity(pressed, hovered),
              },
              focusRing(theme, isFocused),
            ];
          }}
        >
          <Icon name="plus" size={theme.layout.iconSize} tone="textMuted" />
          <Text variant="body" tone="textMuted">
            {snapshot.value === 'saving' ? 'saving…' : 'add a task'}
          </Text>
          <View style={{ flex: 1 }} />
          <Text variant="micro" tone="textSubtle" tabular>
            {capacity.used} / {capacity.max}
          </Text>
        </Pressable>
      ) : null}

      {snapshot.value === 'atCapacity' ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            paddingHorizontal: theme.layout.gutter,
            paddingVertical: theme.space[4],
            gap: theme.space[1],
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space[3] }}>
            <Text variant="body" tone="text">
              five is the limit.
            </Text>
            <View style={{ flex: 1 }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={close}
              style={(state) => {
                const { pressed, hovered, focused: isFocused } = readInteractionState(state);
                return [
                  {
                    width: theme.layout.controlHeight,
                    height: theme.layout.controlHeight,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: interactionOpacity(pressed, hovered),
                  },
                  focusRing(theme, isFocused),
                ];
              }}
            >
              <Icon name="close" size={theme.layout.iconSize} tone="textMuted" />
            </Pressable>
          </View>
          <Text variant="caption" tone="textMuted">
            complete one, or let go of one, to make room.
          </Text>
        </View>
      ) : null}

      {snapshot.value === 'composing' || snapshot.value === 'error' ? (
        <View
          style={{
            paddingHorizontal: theme.layout.gutter,
            paddingVertical: theme.space[3],
            gap: theme.space[2],
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space[3] }}>
            <View style={{ flex: 1 }}>
              <TextInput
                autoFocus
                value={draft}
                onChangeText={(value) => send({ type: 'CHANGE', value })}
                onSubmitEditing={() => send({ type: 'SUBMIT' })}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onKeyPress={(event) => {
                  if (event.nativeEvent.key === 'Escape') close();
                }}
                placeholder="what matters?"
                placeholderTextColor={theme.colors.textSubtle}
                selectionColor={theme.colors.text}
                keyboardAppearance={theme.appearance}
                returnKeyType="done"
                autoCapitalize="sentences"
                autoComplete="off"
                textContentType="none"
                underlineColorAndroid="transparent"
                maxLength={TASK_TITLE_MAX_LENGTH}
                accessibilityLabel="New task"
                accessibilityHint="Press done to add the task"
                style={{
                  color: theme.colors.text,
                  fontSize: theme.type.title.fontSize,
                  lineHeight: theme.type.title.lineHeight,
                  letterSpacing: theme.type.title.letterSpacing,
                  paddingVertical: theme.space[2],
                  borderBottomWidth: theme.layout.hairline,
                  borderBottomColor: theme.colors.border,
                  // The underline below is the focus cue; the browser ring doubles it.
                  outlineWidth: 0,
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: theme.layout.focusRingWidth,
                  backgroundColor: theme.colors.text,
                  opacity: focused ? 1 : 0,
                }}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close composer"
              onPress={close}
              style={(state) => {
                const { pressed, hovered, focused: isFocused } = readInteractionState(state);
                return [
                  {
                    width: theme.layout.controlHeight,
                    height: theme.layout.controlHeight,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: interactionOpacity(pressed, hovered),
                  },
                  focusRing(theme, isFocused),
                ];
              }}
            >
              <Icon name="close" size={theme.layout.iconSize} tone="textMuted" />
            </Pressable>
            <Button
              label={snapshot.value === 'error' ? 'retry' : 'add'}
              size="sm"
              variant={valid ? 'solid' : 'outline'}
              disabled={!valid}
              onPress={() => send({ type: snapshot.value === 'error' ? 'RETRY' : 'SUBMIT' })}
            />
          </View>

          {snapshot.value === 'error' ? (
            <Text variant="caption" tone="textMuted" accessibilityRole="alert">
              {snapshot.context.error ?? 'could not save that task.'} your draft is safe.
            </Text>
          ) : snapshot.context.issue ? (
            <Text variant="caption" tone="textMuted" accessibilityLiveRegion="polite">
              {snapshot.context.issue === 'empty' ? 'write something first.' : 'that title is too long.'}
            </Text>
          ) : null}
        </View>
      ) : null}
      <Hairline />
    </View>
  );
}
