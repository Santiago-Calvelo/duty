import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { borderWidth, colors, fontFamily, minTouchTarget, radius, spacing } from '@/theme';

import { AppText } from './app-text';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Describe qué controla (p. ej. “Sección del programa”). */
  accessibilityLabel: string;
}

/**
 * Control segmentado accesible (tablist). El seleccionado se distingue por relleno,
 * peso tipográfico y estado `selected` — no solo por color.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedControlProps<T>) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={styles.row}>
      {options.map((option) => (
        <Segment key={option.value} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
      ))}
    </View>
  );
}

function Segment({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.segment,
        selected ? styles.selected : styles.idle,
        focused && styles.focused,
        pressed && !selected && styles.pressed,
      ]}
    >
      <AppText variant="label" color={selected ? 'textOnPrimary' : 'textPrimary'} style={selected && styles.selectedLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
  segment: {
    flex: 1,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: borderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  idle: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
  selectedLabel: { fontFamily: fontFamily.bodySemiBold },
  focused: { borderColor: colors.focusRing, borderWidth: borderWidth.focus },
  pressed: { backgroundColor: colors.surfaceInteractive },
});
