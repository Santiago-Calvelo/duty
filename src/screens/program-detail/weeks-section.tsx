import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { Surface } from '@/components/ui/surface';
import { SurfaceFill } from '@/components/ui/surface-fill';
import { formatKg, formatRir, formatSignedPercent, weekAxisLabel } from '@/domain/format';
import { weeklyLoadChange } from '@/domain/metrics';
import type { Program, WeekPlan } from '@/domain/types';
import { borderWidth, radius, spacing, useTheme } from '@/theme';

export function WeeksSection({ program, onOpenWeek }: { program: Program; onOpenWeek: (week: number) => void }) {
  return (
    <View style={styles.blocks}>
      {program.mesocycles.map((m, i) => (
        <Surface key={i} style={styles.card}>
          <SectionHeader title={m.name} subtitle={`Mesocycle ${i + 1} · ${m.weeks} weeks`} />
          <View style={styles.list}>
            {program.weeks
              .filter((week) => week.mesocycle === i)
              .map((week) => (
                <WeekRow key={week.index} program={program} week={week} onPress={() => onOpenWeek(week.index)} />
              ))}
          </View>
        </Surface>
      ))}
    </View>
  );
}

function WeekRow({ program, week, onPress }: { program: Program; week: WeekPlan; onPress: () => void }) {
  const { colors, edge } = useTheme();
  const change = weeklyLoadChange(program, week.index);
  const changeText = formatSignedPercent(change);
  const isCurrent = week.status === 'in-progress';
  const details = [week.deload ? 'Deload' : null, formatRir(week.rir), week.tonnageKg ? formatKg(week.tonnageKg) : null].filter(Boolean).join(' · ');
  const label = `Week ${week.index}: ${week.plannedSets} planned sets. ${details}.${changeText ? ` ${changeText} load compared with the previous week.` : ''}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Shows the sessions of this week"
      onPress={onPress}
      style={({ pressed }) => [styles.row, edge(isCurrent ? 'active' : 'inset'), pressed && { opacity: 0.85 }]}
    >
      <SurfaceFill tone={isCurrent ? 'active' : 'inset'} />
      <AppText variant="dataStrong" color={isCurrent ? 'highlight' : 'textMuted'} style={styles.weekLabel}>
        {weekAxisLabel(week.index)}
      </AppText>
      <View style={styles.main}>
        <AppText variant="bodyStrong">{`${week.plannedSets} sets`}</AppText>
        <AppText variant="secondary" color="textMuted">
          {details}
        </AppText>
      </View>
      <View style={styles.aside}>
        <StatusIndicator status={week.status} />
        {changeText && change != null ? (
          <View style={styles.delta}>
            <Icon name={change > 0 ? 'arrowUp' : change < 0 ? 'arrowDown' : 'minus'} size={14} color={colors.primary} />
            <AppText variant="data" color="primary">
              {`${changeText} kg`}
            </AppText>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.md },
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
