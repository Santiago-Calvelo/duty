import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { Surface } from '@/components/ui/surface';
import { SurfaceFill } from '@/components/ui/surface-fill';
import { formatSignedPercent, weekAxisLabel } from '@/domain/format';
import { weeklyVolumeChange } from '@/domain/metrics';
import type { Program, WeekPlan } from '@/domain/types';
import { borderWidth, radius, spacing, useTheme } from '@/theme';

export function WeeksSection({ program }: { program: Program }) {
  return (
    <Surface style={styles.card}>
      <SectionHeader title="Semanas del mesociclo" subtitle="Volumen planificado en sets" />
      <View style={styles.list}>
        {program.weeks.map((week) => (
          <WeekRow key={week.index} program={program} week={week} />
        ))}
      </View>
    </Surface>
  );
}

function WeekRow({ program, week }: { program: Program; week: WeekPlan }) {
  const { colors, edge } = useTheme();
  const change = weeklyVolumeChange(program, week.index);
  const changeText = formatSignedPercent(change);
  const isCurrent = week.index === program.currentWeek;
  const actual = week.actualSets == null ? 'Ejecutado: sin datos' : `Ejecutado: ${week.actualSets} sets`;
  const label = `Semana ${week.index}: ${week.plannedSets} sets planificados. ${actual}.${changeText ? ` ${changeText} respecto de la semana anterior.` : ''}`;

  return (
    <View accessible accessibilityLabel={label} style={[styles.row, edge(isCurrent ? 'active' : 'inset')]}>
      <SurfaceFill tone={isCurrent ? 'active' : 'inset'} />
      <AppText variant="dataStrong" color={isCurrent ? 'highlight' : 'textMuted'} style={styles.weekLabel}>
        {weekAxisLabel(week.index)}
      </AppText>
      <View style={styles.main}>
        <AppText variant="bodyStrong">{`${week.plannedSets} sets`}</AppText>
        <AppText variant="secondary" color="textMuted">
          {actual}
        </AppText>
      </View>
      <View style={styles.aside}>
        <StatusIndicator status={week.status} />
        {changeText && change != null ? (
          <View style={styles.delta}>
            <Icon name={change > 0 ? 'arrowUp' : change < 0 ? 'arrowDown' : 'minus'} size={14} color={colors.primary} />
            <AppText variant="data" color="primary">
              {changeText}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  list: { gap: spacing.xs },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: borderWidth.hairline,
    overflow: 'hidden',
  },
  weekLabel: { width: 40 },
  main: { flex: 1, gap: 2 },
  aside: { alignItems: 'flex-end', gap: 2 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
