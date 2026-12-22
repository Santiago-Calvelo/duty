import { useState } from 'react';
import { Pressable } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { borderWidth, createStyles, minTouchTarget, radius, useTheme } from '@/theme';

export interface IconButtonProps {
  icon: IconName;
  /** Obligatoria: el botón no tiene texto visible. */
  accessibilityLabel: string;
  onPress?: () => void;
  onLongPress?: () => void;
  onPressOut?: () => void;
  disabled?: boolean;
}

/** Botón circular de 48 dp con icono. Estados: default, pressed, focused, disabled. */
export function IconButton({ icon, accessibilityLabel, onPress, onLongPress, onPressOut, disabled = false }: IconButtonProps) {
  const [focused, setFocused] = useState(false);
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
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

const useStyles = createStyles((t) => ({
  base: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.pill,
    borderWidth: borderWidth.hairline,
    ...t.edge('control'),
    backgroundColor: t.colors.controlFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focused: { ...t.focus, borderWidth: borderWidth.focus },
  pressed: { opacity: 0.8, transform: [{ scale: 0.96 }] },
  disabled: { opacity: 0.45 },
}));
