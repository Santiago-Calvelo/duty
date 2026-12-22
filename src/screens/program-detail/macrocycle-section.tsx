import { StyleSheet, View } from 'react-native';

import { WeekBars } from '@/components/charts/week-bars';
import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { weekRange } from '@/domain/program';
import type { Program } from '@/domain/types';
import { spacing } from '@/theme';

/** El programa entero: dónde estás y qué sigue. */
export function MacrocycleSection({ program, onOpenBlock }: { program: Program; onOpenBlock: (block: number) => void }) {
  const active = program.phase === 'active';
  const now = program.weeks[program.currentWeek - 1];
  const sets = program.weeks.map((w) => w.plannedSets);
  return (
    <>
      <Surface style={styles.card}>
        <SectionHeader title="Planned sets" subtitle={`${Math.min(...sets)} to ${Math.max(...sets)} a week.${program.weeks.some((w) => w.deload) ? ' Outlined weeks are deloads.' : ''}`} />
        <WeekBars weeks={program.weeks} current={active ? program.currentWeek : undefined} />
      </Surface>
      <SectionHeader title="Mesocycles" />
      <View style={styles.list}>
        {program.mesocycles.map((m, i) => {
          const weeks = program.weeks.filter((w) => w.mesocycle === i);
          const current = active && now.mesocycle === i;
          const past = weeks.every((w) => w.status === 'completed');
          const state = current ? 'Current' : past ? 'Past' : 'Planned';
          const range = weekRange(weeks[0].index, weeks.length);
          return (
            <ListRow
              key={i}
              icon={current ? 'play' : past ? 'clock' : 'planned'}
              title={m.name}
              lines={[range]}
              trailing={
                <AppText variant="secondary" color="textMuted">
                  {state}
                </AppText>
              }
              end="chevronRight"
              selected={current}
              accessibilityLabel={`${m.name}, ${range}. ${state}`}
              accessibilityHint="Opens this mesocycle"
              onPress={() => onOpenBlock(i)}
            />
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.sm }, list: { gap: spacing.xs } });
