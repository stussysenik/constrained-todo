import { Pressable, View } from 'react-native';
import { Text, useTheme } from '@do/design';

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
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        borderWidth: theme.layout.hairline,
        borderColor: theme.colors.border,
        borderRadius: theme.radii.full,
        padding: 2,
        gap: 2,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            style={{
              paddingHorizontal: theme.space[3],
              paddingVertical: theme.space[2],
              borderRadius: theme.radii.full,
              backgroundColor: selected ? theme.colors.inverse : 'transparent',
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
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      aria-checked={value}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={{
        width: 48,
        height: 28,
        borderRadius: theme.radii.full,
        borderWidth: theme.layout.hairline,
        borderColor: value ? theme.colors.text : theme.colors.borderStrong,
        backgroundColor: value ? theme.colors.text : 'transparent',
        justifyContent: 'center',
        paddingHorizontal: 3,
        alignItems: value ? 'flex-end' : 'flex-start',
      }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: value ? theme.colors.onInverse : theme.colors.borderStrong,
        }}
      />
    </Pressable>
  );
}
