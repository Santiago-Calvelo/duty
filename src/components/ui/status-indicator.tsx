import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { radius, spacing, useTheme, type ColorToken } from '@/theme';

import { AppText } from './app-text';

export type StatusKind = 'completed' | 'in-progress' | 'planned' | 'today' | 'past';

interface StatusSpec {
  label: string;
  icon: IconName;
  color: ColorToken;
}

/** Cada estado combina icono + texto + color: nunca depende solo del color. */
const STATUS: Record<StatusKind, StatusSpec> = {
  completed: { label: 'Completed', icon: 'checkCircle', color: 'success' },
  'in-progress': { label: 'In progress', icon: 'inProgress', color: 'inProgress' },
  planned: { label: 'Planned', icon: 'planned', color: 'planned' },
  past: { label: 'Past', icon: 'clock', color: 'planned' },
  today: { label: 'Today', icon: 'calendarToday', color: 'highlight' },
};

export interface StatusIndicatorProps {
  status: StatusKind;
  /** `chip`: con fondo y borde; `inline`: solo icono y texto. */
  appearance?: 'chip' | 'inline';
  /** Oculta el icono (p. ej. cuando la fila ya lo muestra a la izquierda). */
  showIcon?: boolean;
}

export function StatusIndicator({ status, appearance = 'inline', showIcon = true }: StatusIndicatorProps) {
  const { colors } = useTheme();
  const spec = STATUS[status];
  const tint = colors[spec.color];
  return (
    <View
      accessible
      accessibilityLabel={spec.label}
      style={[styles.base, appearance === 'chip' && [styles.chip, { borderColor: colors.chipBorder, backgroundColor: colors.chipFill }]]}
    >
      {showIcon ? <Icon name={spec.icon} size={16} color={tint} /> : null}
      <AppText variant="secondaryStrong" style={{ color: tint }}>
        {spec.label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  chip: {
    paddingVertical: spacing.xxs + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
