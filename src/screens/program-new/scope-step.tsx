import { View } from 'react-native';

import type { IconName } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Stepper } from '@/components/ui/stepper';
import { Surface } from '@/components/ui/surface';
import { LENGTHS, type Effort, type Goal, type PlanLevel, type PlannedBlock } from '@/domain/planner';
import { weeksText } from '@/domain/program';
import { borderWidth, createStyles, radius, spacing } from '@/theme';

/** Lo que se elige en el primer paso: con esto se arma el plan. */
export interface Scope {
  level: PlanLevel;
  goal: Goal;
  effort: Effort;
  weeks: { meso: number; macro: number };
}

const LEVELS = [
  { value: 'micro', label: 'Microcycle' },
  { value: 'meso', label: 'Mesocycle' },
  { value: 'macro', label: 'Macrocycle' },
] as const;

const INTRO: Record<PlanLevel, { title: string; text: string }> = {
  micro: { title: 'One week', text: 'Your routines placed so each muscle can recover.' },
  meso: { title: 'One block, one goal', text: 'A little harder each week, then a deload week.' },
  macro: { title: 'Several blocks, one long-term goal', text: 'Each block prepares the next one.' },
};

interface Option<T> {
  value: T;
  label: string;
  help: string;
  icon: IconName;
}
export const EFFORTS: Option<Effort>[] = [
  { value: 'hard', label: 'Hard', help: 'Stop 1 rep before failure', icon: 'arrowUp' },
  { value: 'normal', label: 'Normal', help: 'Stop 2 reps before failure', icon: 'dumbbell' },
  { value: 'deload', label: 'Deload', help: 'Half the sets, 10% less weight', icon: 'arrowDown' },
];
export const GOALS: Option<Goal>[] = [
  { value: 'strength', label: 'Strength', help: 'Lift more weight', icon: 'target' },
  { value: 'muscle', label: 'Muscle', help: 'Do more work over time', icon: 'volume' },
  { value: 'maintenance', label: 'Maintenance', help: 'Keep your level with fewer sets', icon: 'sync' },
];

function Options<T extends string>({ title, options, value, onChange }: { title: string; options: Option<T>[]; value: T; onChange: (value: T) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <SectionHeader title={title} />
      <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.list}>
        {options.map((o) => (
          <ListRow key={o.value} role="radio" icon={o.icon} title={o.label} lines={[o.help]} selected={o.value === value} end={o.value === value ? 'check' : undefined} onPress={() => onChange(o.value)} />
        ))}
      </View>
    </View>
  );
}

/** Paso 1: qué se planifica (semana, mesociclo o macrociclo), con qué objetivo y cuánto dura. */
export function ScopeStep({ scope, blocks, onChange }: { scope: Scope; blocks: PlannedBlock[]; onChange: (scope: Scope) => void }) {
  const styles = useStyles();
  const { level } = scope;
  const { title, text } = INTRO[level];
  const length = level === 'micro' ? null : { ...LENGTHS[level], level, weeks: scope.weeks[level] };
  const setWeeks = (weeks: number) => onChange({ ...scope, weeks: { ...scope.weeks, [level]: weeks } });
  return (
    <>
      <SegmentedControl options={LEVELS} value={level} onChange={(l) => onChange({ ...scope, level: l })} accessibilityLabel="What do you want to plan?" />
      <Surface style={styles.group}>
        <SectionHeader title={title} subtitle={text} />
        <Structure level={level} blocks={blocks} />
      </Surface>
      {length ? (
        <>
          <Options title="Goal" options={GOALS} value={scope.goal} onChange={(goal) => onChange({ ...scope, goal })} />
          <Stepper
            label="Length"
            hint={`${length.min} to ${length.max} weeks`}
            value={String(length.weeks)}
            onDecrease={length.weeks > length.min ? () => setWeeks(length.weeks - 1) : undefined}
            onIncrease={length.weeks < length.max ? () => setWeeks(length.weeks + 1) : undefined}
          />
        </>
      ) : (
        <Options title="Effort" options={EFFORTS} value={scope.effort} onChange={(effort) => onChange({ ...scope, effort })} />
      )}
    </>
  );
}

/** Una casilla por semana (o por día, en un microciclo), agrupadas por mesociclo. La descarga va vacía. */
function Structure({ level, blocks }: { level: PlanLevel; blocks: PlannedBlock[] }) {
  const styles = useStyles();
  const named = level === 'macro' && blocks.length <= 3;
  const kinds = blocks.map((b) => b.name.replace(/ \d+$/, ''));
  const total = blocks.reduce((n, b) => n + b.weeks, 0);
  // Con muchos bloques no hay lugar para cada nombre: se cuentan.
  const caption = level === 'micro' ? '7 days' : level === 'meso' ? `${weeksText(total)}, the last one is a deload` : named ? null : [...new Set(kinds)].map((k) => `${kinds.filter((x) => x === k).length} ${k}`).join(', ');
  const groups = level === 'micro' ? [{ name: '7 days', weeks: 7, deload: blocks[0].progression.deload ? 7 : 0 }] : blocks.map((b) => ({ name: b.name, weeks: b.weeks, deload: b.progression.deload ? 1 : 0 }));
  return (
    <View style={styles.structure} accessible accessibilityLabel={caption ?? blocks.map((b) => `${b.name}, ${weeksText(b.weeks)}`).join('. ')}>
      <View style={[styles.strip, blocks.length > 4 && styles.tight]}>
        {groups.map((g, i) => (
          <View key={i} style={{ flex: g.weeks, gap: spacing.xxs }}>
            <View style={[styles.cells, blocks.length > 4 && styles.tightCells]}>
              {Array.from({ length: g.weeks }, (_, w) => (
                <View key={w} style={[styles.cell, w >= g.weeks - g.deload && styles.empty]} />
              ))}
            </View>
            {named ? (
              <AppText variant="secondary" color="textMuted">
                {g.name}
              </AppText>
            ) : null}
          </View>
        ))}
      </View>
      {caption ? (
        <AppText variant="secondary" color="textMuted">
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  group: { gap: spacing.sm },
  list: { gap: spacing.xs },
  structure: { gap: spacing.xxs },
  strip: { flexDirection: 'row', gap: spacing.sm },
  tight: { gap: 5 },
  cells: { flexDirection: 'row', gap: 4 },
  tightCells: { gap: 1 },
  cell: { flex: 1, height: 24, borderRadius: radius.sm / 2, borderWidth: borderWidth.hairline, borderColor: t.colors.chartPlanned, backgroundColor: t.colors.chartPlanned },
  empty: { backgroundColor: 'transparent', borderColor: t.colors.borderStrong },
}));
