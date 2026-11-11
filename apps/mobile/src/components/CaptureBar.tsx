import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useMachine } from '@xstate/react';
import { capacityOf, validateTitle, type Capacity, type Task } from '@do/domain';
import { captureMachine } from '@do/state';
import { Button, Hairline, Icon, Text, useTheme } from '@do/design';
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
 */
export function CaptureBar({ capacity, onCreate, onCreated }: CaptureBarProps) {
  const theme = useTheme();
  const { prefs } = useApp();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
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

  useEffect(() => {
    send({ type: 'CAPACITY', capacity });
  }, [capacity, send]);

  useEffect(() => {
    if (snapshot.value === 'composing') {
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [snapshot.value]);

  const draft = snapshot.context.draft;
  const valid = validateTitle(draft).ok && !capacity.isFull;

  return (
    <View style={{ borderTopWidth: theme.layout.hairline, borderTopColor: theme.colors.border }}>
      {snapshot.value === 'closed' || snapshot.value === 'saving' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a task"
          onPress={() => send({ type: 'OPEN', capacity })}
          disabled={snapshot.value === 'saving'}
          style={({ pressed }) => ({
            height: 60,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.space[3],
            paddingHorizontal: theme.layout.gutter,
            opacity: pressed ? 0.55 : 1,
          })}
        >
          <Icon name="plus" size={18} tone="textMuted" />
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
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => send({ type: 'CLOSE' })} hitSlop={10}>
              <Icon name="close" size={18} tone="textMuted" />
            </Pressable>
          </View>
          <Text variant="caption" tone="textMuted">
            complete one, or let go of one, to make room.
          </Text>
        </View>
      ) : null}

      {snapshot.value === 'composing' || snapshot.value === 'error' ? (
        <View style={{ paddingHorizontal: theme.layout.gutter, paddingVertical: theme.space[3], gap: theme.space[2] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space[3] }}>
            <TextInput
              ref={inputRef}
              value={draft}
              onChangeText={(value) => send({ type: 'CHANGE', value })}
              onSubmitEditing={() => send({ type: 'SUBMIT' })}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="what matters?"
              placeholderTextColor={theme.colors.textSubtle}
              selectionColor={theme.colors.text}
              returnKeyType="done"
              autoCapitalize="sentences"
              maxLength={160}
              accessibilityLabel="New task"
              style={{
                flex: 1,
                color: theme.colors.text,
                fontSize: theme.type.title.fontSize,
                fontWeight: '400',
                paddingVertical: theme.space[2],
                borderBottomWidth: theme.layout.hairline,
                borderBottomColor: focused ? theme.colors.text : theme.colors.border,
                // Suppress the browser's default ring; the underline is the focus cue.
                outlineWidth: 0,
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close composer"
              onPress={() => send({ type: 'CLOSE' })}
              hitSlop={10}
            >
              <Icon name="close" size={18} tone="textMuted" />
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
              {snapshot.context.error ?? 'Could not save that task.'} Your draft is safe.
            </Text>
          ) : snapshot.context.issue ? (
            <Text variant="caption" tone="textMuted">
              {snapshot.context.issue === 'empty' ? 'write something first.' : 'that title is too long.'}
            </Text>
          ) : null}
        </View>
      ) : null}
      <Hairline />
    </View>
  );
}
