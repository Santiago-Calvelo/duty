import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icons/icon';
import { borderWidth, createStyles, maxContentWidth, minTouchTarget, radius, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { SurfaceFill } from './surface-fill';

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
 * Activo = icono y etiqueta en color primario (icono relleno en Inicio); sin barra indicadora.
 */
export function BottomNavigation({ items, activeKey, onNavigate }: BottomNavigationProps) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { edge } = useTheme();
  return (
    <View style={[styles.bar, edge('raised'), { paddingBottom: Math.max(insets.bottom, spacing.xs) }]}>
      <SurfaceFill />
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
  const styles = useStyles();
  const { colors } = useTheme();
  const tint = active ? colors.primary : colors.textMuted;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={item.accessibilityLabel ?? item.label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      // Anillo de foco solo con teclado (:focus-visible en web); un clic con ratón no lo muestra.
      onFocus={(e) => setFocused(Boolean((e.target as unknown as HTMLElement)?.matches?.(':focus-visible') ?? true))}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [styles.item, focused && styles.focused, pressed && styles.pressed]}
    >
      <Icon name={item.icon} size={24} color={tint} filled={active && item.icon === 'home'} />
      <AppText variant={active ? 'secondaryStrong' : 'secondary'} style={{ color: tint }}>
        {item.label}
      </AppText>
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  bar: {
    backgroundColor: t.colors.navFill,
    borderTopWidth: borderWidth.hairline,
    borderLeftWidth: borderWidth.hairline,
    borderRightWidth: borderWidth.hairline,
    borderTopLeftRadius: radius.lg + 8,
    borderTopRightRadius: radius.lg + 8,
    overflow: 'hidden',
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
  focused: t.focus,
  pressed: { backgroundColor: t.colors.surfaceInteractive },
}));
