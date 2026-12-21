import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icons/icon';
import { borderWidth, colors, maxContentWidth, minTouchTarget, radius, spacing } from '@/theme';

import { AppText } from './app-text';

export interface NavItem {
  key: string;
  label: string;
  icon: IconName;
  /** Texto accesible completo; por defecto, la etiqueta. */
  accessibilityLabel?: string;
}

export interface BottomNavigationProps {
  items: readonly NavItem[];
  activeKey: string;
  onNavigate: (key: string) => void;
}

/**
 * Navegación inferior de destinos primarios (sin sidebar). Presentacional: no conoce el router.
 * Activo = icono relleno + color primario + etiqueta en negrita + indicador superior.
 */
export function BottomNavigation({ items, activeKey, onNavigate }: BottomNavigationProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.xs) }]}>
      <View accessibilityRole="tablist" style={styles.row}>
        {items.map((item) => (
          <NavButton key={item.key} item={item} active={item.key === activeKey} onPress={() => onNavigate(item.key)} />
        ))}
      </View>
    </View>
  );
}

function NavButton({ item, active, onPress }: { item: NavItem; active: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  const tint = active ? colors.primary : colors.textMuted;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={item.accessibilityLabel ?? item.label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [styles.item, focused && styles.focused, pressed && styles.pressed]}
    >
      <View style={[styles.indicator, active && styles.indicatorOn]} />
      <Icon name={item.icon} size={24} color={tint} filled={active && item.icon === 'home'} strokeWidth={active ? 2 : 1.75} />
      <AppText variant={active ? 'secondaryStrong' : 'secondary'} style={{ color: tint }}>
        {item.label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: borderWidth.hairline,
    borderTopColor: colors.border,
    paddingTop: spacing.xxs,
    alignItems: 'center',
  },
  row: { flexDirection: 'row', width: '100%', maxWidth: maxContentWidth, paddingHorizontal: spacing.xs },
  item: {
    flex: 1,
    minHeight: minTouchTarget + 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: radius.md,
    borderWidth: borderWidth.hairline,
    borderColor: 'transparent',
  },
  focused: { borderColor: colors.focusRing },
  pressed: { backgroundColor: colors.surfaceInteractive },
  indicator: { position: 'absolute', top: 0, width: 24, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  indicatorOn: { backgroundColor: colors.primary },
});
