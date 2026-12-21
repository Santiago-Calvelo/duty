import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { StatusIndicator, type StatusKind } from '@/components/ui/status-indicator';
import { SurfaceFill } from '@/components/ui/surface-fill';
import type { TrainingSession } from '@/domain/types';
import { borderWidth, createStyles, minTouchTarget, radius, spacing, useTheme, type ColorSet } from '@/theme';

export interface SessionCardProps {
  session: Pick<TrainingSession, 'day' | 'title' | 'status' | 'isToday' | 'exerciseCount'>;
  /** `row`: fila de lista. `featured`: próxima sesión, con botón de reproducción. */
  variant?: 'row' | 'featured';
  /** Con `onPress` es un enlace (y muestra chevron en la tarjeta destacada); sin él es informativa. */
  onPress?: () => void;
  accessibilityHint?: string;
}

function statusKind(session: SessionCardProps['session']): StatusKind {
  if (session.isToday && session.status !== 'completed') return 'today';
  return session.status;
}

const leading = (colors: ColorSet): Record<StatusKind, { icon: IconName; color: string }> => ({
  completed: { icon: 'check', color: colors.primary },
  'in-progress': { icon: 'inProgress', color: colors.inProgress },
  planned: { icon: 'planned', color: colors.planned },
  today: { icon: 'play', color: colors.primary },
});

const STATUS_LABEL: Record<StatusKind, string> = { completed: 'Completed', 'in-progress': 'In progress', planned: 'Planned', today: 'Today' };

export function SessionCard({ session, variant = 'row', onPress, accessibilityHint }: SessionCardProps) {
  const styles = useStyles();
  const { colors, edge } = useTheme();
  const kind = statusKind(session);
  const meta = `Day ${session.day} · ${session.exerciseCount} exercises`;
  const a11yLabel = `Day ${session.day}, ${session.title}. ${session.exerciseCount} exercises. ${kind === 'today' ? 'Today' : STATUS_LABEL[kind]}`.trim();

  // Como la referencia: la sesión destacada es una fila oscura; solo «hoy» en la lista lleva el borde cian.
  const tone = variant !== 'featured' && kind === 'today' ? 'active' : 'inset';

  const body =
    variant === 'featured' ? (
      <>
        <SurfaceFill tone={tone} />
        <View style={styles.playCircle}>
          <Icon name="play" size={22} color={colors.playIcon} />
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
        <SurfaceFill tone={tone} />
        <Icon name={leading(colors)[kind].icon} size={20} color={leading(colors)[kind].color} />
        <View style={styles.texts}>
          <AppText variant="bodyStrong">{`Day ${session.day} · ${session.title}`}</AppText>
        </View>
        <StatusIndicator status={kind} appearance={kind === 'today' ? 'chip' : 'inline'} showIcon={false} />
      </>
    );

  const containerStyle = [styles.base, edge(tone), variant === 'featured' && styles.featured];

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

const useStyles = createStyles((t) => ({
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
    backgroundColor: t.colors.playFill,
    borderWidth: borderWidth.hairline,
    borderColor: t.colors.playEdge,
  },
}));
