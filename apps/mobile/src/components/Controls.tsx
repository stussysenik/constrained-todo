import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import {
  focusRing,
  interactionOpacity,
  readInteractionState,
  Text,
  useTheme,
} from '@do/design';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface SegmentedProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly label: string;
}

/** Inverted-selection segmented control: the selected segment is ink. */
export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        borderWidth: theme.layout.hairline,
        borderColor: theme.colors.border,
        borderRadius: theme.radii.full,
        padding: theme.space[1],
        gap: theme.space[1],
        alignSelf: 'flex-start',
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            style={(state) => {
              const { pressed, hovered, focused } = readInteractionState(state);
              return [
                {
                  minHeight: theme.layout.controlHeight,
                  paddingHorizontal: theme.space[3],
                  borderRadius: theme.radii.full,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected
                    ? theme.colors.inverse
                    : hovered
                      ? theme.colors.surface
                      : 'transparent',
                  opacity: interactionOpacity(pressed, hovered && !selected),
                },
                focusRing(theme, focused),
              ];
            }}
          >
            <Text variant="label" tone={selected ? 'onInverse' : 'textMuted'}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export interface ToggleProps {
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
  readonly label: string;
}

/** A switch with a hairline track, so it belongs to the same drawing. */
export function Toggle({ value, onChange, label }: ToggleProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);
  const distance = theme.layout.switchWidth - theme.layout.switchThumb - theme.space[1] * 2;

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, {
      duration: reducedMotion ? theme.motion.duration.instant : theme.motion.duration.fast,
    });
  }, [progress, reducedMotion, theme.motion.duration.fast, theme.motion.duration.instant, value]);

  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * distance }],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      aria-checked={value}
      onPress={() => onChange(!value)}
      style={(state) => {
        const { pressed, hovered, focused } = readInteractionState(state);
        return [
          {
            width: theme.layout.switchWidth,
            height: theme.layout.controlHeight,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: interactionOpacity(pressed, hovered),
          },
          focusRing(theme, focused),
        ];
      }}
    >
      <View
        pointerEvents="none"
        style={{
          width: theme.layout.switchWidth,
          height: theme.layout.switchHeight,
          borderRadius: theme.radii.full,
          borderWidth: theme.layout.hairline,
          borderColor: value ? theme.colors.text : theme.colors.borderStrong,
          backgroundColor: value ? theme.colors.text : 'transparent',
          justifyContent: 'center',
          paddingHorizontal: theme.space[1],
        }}
      >
        <Animated.View
          style={[
            {
              width: theme.layout.switchThumb,
              height: theme.layout.switchThumb,
              borderRadius: theme.radii.full,
              backgroundColor: value ? theme.colors.onInverse : theme.colors.borderStrong,
            },
            thumb,
          ]}
        />
      </View>
    </Pressable>
  );
}
