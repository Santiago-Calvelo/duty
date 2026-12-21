import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { createStyles, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Surface } from './surface';

export interface UnavailableStateProps {
  icon: IconName;
  title: string;
  /** Explica qué ocurre y qué falta, en lenguaje llano. */
  message: string;
  /** Solo acciones realmente disponibles. */
  action?: ReactNode;
}

/** Estado explícito para funcionalidades pendientes: sin falsos destinos ni acciones muertas. */
export function UnavailableState({ icon, title, message, action }: UnavailableStateProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Surface style={styles.card} accessibilityRole="summary">
      <View style={styles.iconWrap}>
        <Icon name={icon} size={28} color={colors.highlight} />
      </View>
      <AppText variant="section" accessibilityRole="header" style={styles.center}>
        {title}
      </AppText>
      <AppText variant="body" color="textMuted" style={styles.center}>
        {message}
      </AppText>
      {action}
    </Surface>
  );
}

const useStyles = createStyles((t) => ({
  card: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surfaceInteractive,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  center: { textAlign: 'center' },
}));
