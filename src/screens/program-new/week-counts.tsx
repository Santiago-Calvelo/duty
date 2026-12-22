import { View } from 'react-native';

import type { CycleProgression, WeekKind } from '@/api/programs';
import { SectionHeader } from '@/components/ui/section-header';
import { Stepper } from '@/components/ui/stepper';
import { Surface } from '@/components/ui/surface';
import { cycleWeeks, KIND_LABEL, KINDS, MAX_WEEKS } from '@/domain/planner';
import { weeksText } from '@/domain/program';
import { borderWidth, createStyles, spacing } from '@/theme';

const HINTS: Record<WeekKind, string> = { normal: 'To start', load: 'The hard weeks', deload: 'Always last' };

/** Cuántas semanas de cada tipo tiene un mesociclo. */
export function WeekCounts({ title, value, onChange }: { title: (weeks: string) => string; value: CycleProgression; onChange: (value: CycleProgression) => void }) {
  const styles = useStyles();
  const total = cycleWeeks(value);
  const set = (kind: WeekKind, weeks: number) => () => onChange({ ...value, cycle: { ...value.cycle, [kind]: { ...value.cycle[kind], weeks } } });
  return (
    <Surface>
      <SectionHeader title={title(weeksText(total))} subtitle={total === MAX_WEEKS ? `${MAX_WEEKS} is the maximum` : undefined} />
      {KINDS.map((kind, i) => {
        const { weeks } = value.cycle[kind];
        return (
          <View key={kind} style={[styles.row, i > 0 && styles.line]}>
            <Stepper label={KIND_LABEL[kind]} hint={HINTS[kind]} value={String(weeks)} onDecrease={weeks > 0 && total > 1 ? set(kind, weeks - 1) : undefined} onIncrease={total < MAX_WEEKS ? set(kind, weeks + 1) : undefined} />
          </View>
        );
      })}
    </Surface>
  );
}

const useStyles = createStyles((t) => ({
  row: { paddingVertical: spacing.sm },
  line: { borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
}));
