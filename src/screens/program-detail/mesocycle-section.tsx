import { StyleSheet, View } from 'react-native';

import { WeekBars } from '@/components/charts/week-bars';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { formatRir } from '@/domain/format';
import { weeklyVolumeChange } from '@/domain/metrics';
import { describeProgression } from '@/domain/planner';
import { weekRange } from '@/domain/program';
import type { Program, WeekPlan } from '@/domain/types';
import { spacing } from '@/theme';

/** `Week 3 has 44 sets, 4.8% more than week 2`. */
function volumeText(program: Program, week: WeekPlan): string {
  const change = weeklyVolumeChange(program, week.index);
  const text = `Week ${week.index} has ${week.plannedSets} sets`;
  if (change == null) return text;
  const pct = Math.round(Math.abs(change) * 1000) / 10;
  return pct ? `${text}, ${pct}% ${change > 0 ? 'more' : 'fewer'} than week ${week.index - 1}` : `${text}, the same as week ${week.index - 1}`;
}

export interface MesocycleSectionProps {
  program: Program;
  /** Posición del mesociclo, desde 0. */
  block: number;
  onOpenWeek: (week: number) => void;
  onBackToCurrent: () => void;
}

/** Un mesociclo: volumen de cada semana y acceso a cada una. */
export function MesocycleSection({ program, block, onOpenWeek, onBackToCurrent }: MesocycleSectionProps) {
  const mesocycle = program.mesocycles[block];
  const weeks = program.weeks.filter((w) => w.mesocycle === block);
  const now = program.phase === 'active' ? weeks.find((w) => w.index === program.currentWeek) : undefined;
  const currentBlock = program.weeks[program.currentWeek - 1].mesocycle;
  return (
    <>
      {block === currentBlock ? null : (
        <>
          <SectionHeader title={mesocycle.name} subtitle={weekRange(weeks[0].index, weeks.length)} />
          <Button label={`Back to ${program.mesocycles[currentBlock].name}`} variant="secondary" onPress={onBackToCurrent} />
        </>
      )}
      <Surface style={styles.card}>
        <SectionHeader title="Planned sets" subtitle={now ? volumeText(program, now) : 'Total of each week'} />
        <WeekBars weeks={weeks} current={now?.index} />
        <AppText variant="secondary" color="textMuted">
          {`Progression: ${describeProgression(mesocycle.progression, mesocycle.weeks)}.`}
        </AppText>
      </Surface>
      <SectionHeader title="Weeks" />
      <View style={styles.list}>
        {weeks.map((w) => {
          const current = w === now;
          const state = current ? (w.deload ? 'Current deload' : 'Current') : w.deload ? 'Deload' : w.status === 'completed' ? 'Past' : 'Planned';
          return (
            <ListRow
              key={w.index}
              icon={current ? 'play' : w.status === 'completed' ? 'clock' : 'planned'}
              title={`Week ${w.index}`}
              lines={[[`${w.plannedSets} sets`, formatRir(w.rir)].filter(Boolean).join(', ')]}
              trailing={
                <AppText variant="secondary" color="textMuted">
                  {state}
                </AppText>
              }
              end="chevronRight"
              selected={current}
              accessibilityLabel={`Week ${w.index}, ${state}. ${w.plannedSets} sets. ${formatRir(w.rir) ?? ''}`}
              accessibilityHint="Opens this week"
              onPress={() => onOpenWeek(w.index)}
            />
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.sm }, list: { gap: spacing.xs } });
