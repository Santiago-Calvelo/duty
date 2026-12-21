import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { borderWidth, colors, edgeColors, focusEdges, minTouchTarget, radius } from '@/theme';

export interface IconButtonProps {
  icon: IconName;
  /** Obligatoria: el botón no tiene texto visible. */
  accessibilityLabel: string;
  onPress?: () => void;
  disabled?: boolean;
}

/** Botón circular de 48 dp con icono. Estados: default, pressed, focused, disabled. */
export function IconButton({ icon, accessibilityLabel, onPress, disabled = false }: IconButtonProps) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        focused && styles.focused,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={24} color={colors.textPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.pill,
    borderWidth: borderWidth.hairline,
    ...edgeColors('raised'),
    backgroundColor: 'rgba(6, 35, 49, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  focused: { ...focusEdges(colors.focusRing), borderWidth: borderWidth.focus },
  pressed: { opacity: 0.8, transform: [{ scale: 0.96 }] },
  disabled: { opacity: 0.45 },
});
