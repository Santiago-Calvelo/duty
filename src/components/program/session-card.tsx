import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { StatusIndicator, type StatusKind } from '@/components/ui/status-indicator';
import type { TrainingSession } from '@/domain/types';
import { borderWidth, colors, minTouchTarget, radius, spacing } from '@/theme';

export interface SessionCardProps {
  session: Pick<TrainingSession, 'day' | 'title' | 'status' | 'isToday' | 'exerciseCount'>;
  /** `row`: fila de lista. `featured`: próxima sesión, con botón de reproducción. */
  variant?: 'row' | 'featured';
  /** Solo si existe un destino real. Sin `onPress` la tarjeta es informativa (sin chevron). */
  onPress?: () => void;
  accessibilityHint?: string;
}

function statusKind(session: SessionCardProps['session']): StatusKind {
  if (session.isToday && session.status !== 'completed') return 'today';
  return session.status;
}

const LEADING: Record<StatusKind, { icon: IconName; color: string }> = {
  completed: { icon: 'check', color: colors.success },
  'in-progress': { icon: 'ring', color: colors.inProgress },
  planned: { icon: 'ring', color: colors.planned },
  today: { icon: 'play', color: colors.primary },
};

export function SessionCard({ session, variant = 'row', onPress, accessibilityHint }: SessionCardProps) {
  const kind = statusKind(session);
  const meta = `Día ${session.day} · ${session.exerciseCount} ejercicios`;
  const a11yLabel = `${session.title}. ${meta}. ${kind === 'today' ? 'Hoy' : ''}`.trim();

  const body =
    variant === 'featured' ? (
      <>
        <View style={styles.playCircle}>
          <Icon name="play" size={22} color={colors.primary} filled />
        </View>
        <View style={styles.texts}>
          <AppText variant="section">{session.title}</AppText>
          <AppText variant="secondary" color="textMuted">
            {meta}
          </AppText>
        </View>
        {onPress ? <Icon name="chevronRight" size={22} color={colors.textPrimary} /> : null}
      </>
    ) : (
      <>
        <Icon name={LEADING[kind].icon} size={20} color={LEADING[kind].color} filled={kind === 'today'} strokeWidth={2} />
        <View style={styles.texts}>
          <AppText variant="bodyStrong">{`Día ${session.day} · ${session.title}`}</AppText>
          <AppText variant="secondary" color="textMuted">
            {`${session.exerciseCount} ejercicios`}
          </AppText>
        </View>
        <StatusIndicator status={kind} appearance={kind === 'today' ? 'chip' : 'inline'} showIcon={false} />
        {onPress ? <Icon name="chevronRight" size={20} color={colors.textMuted} /> : null}
      </>
    );

  const containerStyle = [styles.base, kind === 'today' && styles.today, variant === 'featured' && styles.featured];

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
    borderColor: colors.border,
    backgroundColor: colors.backgroundDeep,
  },
  today: { borderColor: colors.primary, backgroundColor: colors.surfaceInteractive },
  featured: { minHeight: 72, backgroundColor: colors.surfaceInteractive, paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  texts: { flex: 1, gap: 2 },
  playCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
});
