import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useMachine } from '@xstate/react';
import {
  SWIPE_THRESHOLD_RATIO,
  SWIPE_VELOCITY_THRESHOLD,
  type Resolution,
  type Task,
} from '@do/domain';
import { taskRowMachine, type TaskRowEvent } from '@do/state';
import { Hairline, Icon, Text, useTheme } from '@do/design';
import { haptic } from '../lib/haptics';
import { useApp } from '../providers/AppProvider';

export interface TaskRowProps {
  readonly task: Task;
  readonly index: number;
  readonly commit: (task: Task, resolution: Resolution) => Promise<void>;
  readonly onResolved: (task: Task, resolution: Resolution, index: number) => void;
  readonly onError: (message: string) => void;
}

/**
 * The row is a thin projection of `taskRowMachine`:
 * shared values give the 60fps feel, the machine owns every decision. The
 * arithmetic below mirrors `resolveSwipe` only for the haptic edge; the
 * commit decision is always the machine's.
 */
export function TaskRow({ task, index, commit, onResolved, onError }: TaskRowProps) {
  const theme = useTheme();
  const { prefs } = useApp();
  const [exit, setExit] = useState<Resolution | null>(null);
  const notified = useRef(false);
  const widthRef = useRef(0);
  const translateX = useSharedValue(0);
  const width = useSharedValue(0);
  const armed = useSharedValue(false);

  const [snapshot, send] = useMachine(taskRowMachine, {
    input: {
      task,
      commit,
      onResolved: (_task, resolution) => setExit(resolution),
      onError,
    },
  });

  const dispatch = useCallback((event: TaskRowEvent) => send(event), [send]);
  const buzz = useCallback(() => haptic('select', prefs.haptics), [prefs.haptics]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .failOffsetY([-14, 14])
        // `onStart` (not `onBegin`): a tap must reach the circle, not open a drag.
        .onStart(() => {
          'worklet';
          armed.value = false;
          runOnJS(dispatch)({ type: 'DRAG_START' });
        })
        .onUpdate((event) => {
          'worklet';
          const rowWidth = width.value;
          if (!rowWidth) return;
          const limit = rowWidth * 1.15;
          translateX.value = Math.max(-limit, Math.min(limit, event.translationX));

          const nextArmed =
            Math.abs(event.translationX) >= rowWidth * SWIPE_THRESHOLD_RATIO ||
            (Math.abs(event.velocityX) >= SWIPE_VELOCITY_THRESHOLD && Math.abs(event.translationX) > 6);
          if (nextArmed !== armed.value) {
            armed.value = nextArmed;
            if (nextArmed) runOnJS(buzz)();
            runOnJS(dispatch)({
              type: 'DRAG_MOVE',
              dx: event.translationX,
              velocityX: event.velocityX,
              width: rowWidth,
            });
          }
        })
        .onEnd((event) => {
          'worklet';
          const rowWidth = width.value;
          runOnJS(dispatch)({
            type: 'DRAG_MOVE',
            dx: event.translationX,
            velocityX: event.velocityX,
            width: rowWidth,
          });
          runOnJS(dispatch)({ type: 'DRAG_END' });
          // Mirrors resolveSwipe's arming rule; the machine recomputes it.
          const threshold = rowWidth * SWIPE_THRESHOLD_RATIO;
          const flick =
            Math.abs(event.velocityX) >= SWIPE_VELOCITY_THRESHOLD &&
            Math.sign(event.velocityX) === Math.sign(event.translationX);
          if (Math.abs(event.translationX) < threshold && !flick) {
            translateX.value = withSpring(0, theme.motion.spring.rest);
          }
        }),
    [armed, buzz, dispatch, theme.motion.spring.rest, translateX, width],
  );

  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));
  const completeHintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, width.value * 0.14], [0, 1], Extrapolation.CLAMP),
  }));
  const abandonHintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-width.value * 0.14, 0], [1, 0], Extrapolation.CLAMP),
  }));

  // Once the write lands, leave the list in the direction of the decision.
  useEffect(() => {
    if (!exit || notified.current) return;
    notified.current = true;
    haptic(exit === 'done' ? 'success' : 'warn', prefs.haptics);
    const distance = widthRef.current || 400;
    translateX.value = withTiming(
      exit === 'done' ? distance : -distance,
      { duration: theme.motion.duration.base, easing: Easing.out(Easing.quad) },
      (finished) => {
        if (finished) runOnJS(onResolved)(task, exit, index);
      },
    );
  }, [exit, index, onResolved, prefs.haptics, task, theme.motion.duration.base, translateX]);

  const committing = snapshot.value === 'committing' || snapshot.value === 'resolved';
  const resting = snapshot.value === 'resting';

  return (
    <Animated.View
      onLayout={(event) => {
        widthRef.current = event.nativeEvent.layout.width;
        width.value = event.nativeEvent.layout.width;
      }}
      style={{ backgroundColor: theme.colors.canvas }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          inset: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: theme.layout.gutter,
        }}
      >
        <Animated.View style={completeHintStyle}>
          <Text variant="micro" uppercase tone="textMuted">
            complete
          </Text>
        </Animated.View>
        <Animated.View style={abandonHintStyle}>
          <Text variant="micro" uppercase tone="textMuted">
            let go
          </Text>
        </Animated.View>
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View style={contentStyle}>
          <View
            style={{
              height: theme.layout.taskRowHeight,
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.space[4],
              paddingHorizontal: theme.layout.gutter,
              backgroundColor: theme.colors.canvas,
            }}
          >
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: committing, disabled: !resting }}
              accessibilityLabel={`Complete ${task.title}`}
              onPress={() => send({ type: 'TAP' })}
              disabled={!resting}
              hitSlop={12}
              style={({ pressed }) => ({
                width: theme.layout.checkboxSize,
                height: theme.layout.checkboxSize,
                borderRadius: theme.layout.checkboxSize / 2,
                borderWidth: 1.5,
                borderColor: committing ? theme.colors.text : theme.colors.borderStrong,
                backgroundColor: committing ? theme.colors.text : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.5 : 1,
              })}
            >
              {committing ? <Icon name="check" size={13} tone="onInverse" /> : null}
            </Pressable>

            <View style={{ flex: 1 }}>
              <Text variant="title" numberOfLines={1}>
                {task.title}
              </Text>
              {snapshot.value === 'error' ? (
                <Text variant="caption" tone="textMuted" numberOfLines={1}>
                  {snapshot.context.error ?? 'Could not update that task.'}
                </Text>
              ) : null}
            </View>

            {snapshot.value === 'error' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry"
                onPress={() => send({ type: 'RETRY' })}
                hitSlop={10}
              >
                <Text variant="micro" uppercase tone="textMuted">
                  retry
                </Text>
              </Pressable>
            ) : null}
          </View>
          <Hairline />
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}
