import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { borderWidth, createStyles, fontFamily, minTouchTarget, radius, spacing } from '@/theme';

import { AppText } from './app-text';
import { SurfaceFill } from './surface-fill';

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
  const styles = useStyles();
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
  const styles = useStyles();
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
      <SurfaceFill tone={selected ? 'selected' : 'control'} />
      <AppText variant="label" color={selected ? 'textOnPrimary' : 'textPrimary'} style={selected && styles.selectedLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  row: { flexDirection: 'row', gap: spacing.xs },
  segment: {
    flex: 1,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: borderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  selected: t.edge('selected'),
  idle: t.edge('control'),
  selectedLabel: { fontFamily: fontFamily.bodySemiBold },
  focused: { ...t.focus, borderWidth: borderWidth.focus },
  pressed: { backgroundColor: t.colors.controlPressed },
}));
