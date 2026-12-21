import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { StatusIndicator, type StatusKind } from '@/components/ui/status-indicator';
import { SurfaceFill } from '@/components/ui/surface-fill';
import type { TrainingSession } from '@/domain/types';
import { borderWidth, colors, edgeColors, minTouchTarget, radius, spacing } from '@/theme';

export interface SessionCardProps {
  session: Pick<TrainingSession, 'day' | 'title' | 'status' | 'isToday' | 'exerciseCount'>;
  /** `row`: fila de lista. `featured`: próxima sesión, con botón de reproducción. */
  variant?: 'row' | 'featured';
  /** Con `onPress` es un enlace; sin él la tarjeta es informativa (el chevron es solo estilo, como en la referencia). */
  onPress?: () => void;
  accessibilityHint?: string;
}

function statusKind(session: SessionCardProps['session']): StatusKind {
  if (session.isToday && session.status !== 'completed') return 'today';
  return session.status;
}

const LEADING: Record<StatusKind, { icon: IconName; color: string }> = {
  completed: { icon: 'check', color: colors.primary },
  'in-progress': { icon: 'inProgress', color: colors.inProgress },
  planned: { icon: 'planned', color: colors.planned },
  today: { icon: 'play', color: colors.primary },
};

const STATUS_LABEL: Record<StatusKind, string> = { completed: 'Completado', 'in-progress': 'En curso', planned: 'Planificado', today: 'Hoy' };

export function SessionCard({ session, variant = 'row', onPress, accessibilityHint }: SessionCardProps) {
  const kind = statusKind(session);
  const meta = `Día ${session.day} · ${session.exerciseCount} ejercicios`;
  const a11yLabel = `Día ${session.day}, ${session.title}. ${session.exerciseCount} ejercicios. ${kind === 'today' ? 'Hoy' : STATUS_LABEL[kind]}`.trim();

  // Como la referencia: la sesión destacada es una fila oscura; solo «hoy» en la lista lleva el borde cian.
  const tone = variant !== 'featured' && kind === 'today' ? 'active' : 'inset';

  const body =
    variant === 'featured' ? (
      <>
        <SurfaceFill tone={tone} />
        <View style={styles.playCircle}>
          <Icon name="play" size={22} color={colors.primary} />
        </View>
        <View style={styles.texts}>
          <AppText variant="section">{session.title}</AppText>
          <AppText variant="secondary" color="textMuted">
            {meta}
          </AppText>
        </View>
        <Icon name="chevronRight" size={22} color={colors.textPrimary} />
      </>
    ) : (
      <>
        <SurfaceFill tone={tone} />
        <Icon name={LEADING[kind].icon} size={20} color={LEADING[kind].color} />
        <View style={styles.texts}>
          <AppText variant="bodyStrong">{`Día ${session.day} · ${session.title}`}</AppText>
        </View>
        <StatusIndicator status={kind} appearance={kind === 'today' ? 'chip' : 'inline'} showIcon={false} />
        <Icon name="chevronRight" size={20} color={colors.textPrimary} />
      </>
    );

  const containerStyle = [styles.base, edgeColors(tone), variant === 'featured' && styles.featured];

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={a11yLabel} style={containerStyle}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={a11yLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [containerStyle, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: borderWidth.hairline,
    overflow: 'hidden',
  },
  featured: { minHeight: 72, paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  texts: { flex: 1, gap: 2 },
  playCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(36, 126, 150, 0.45)',
    borderWidth: borderWidth.hairline,
    borderColor: 'rgba(140, 213, 223, 0.35)',
  },
});
