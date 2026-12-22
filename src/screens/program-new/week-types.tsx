import { useState } from 'react';
import { View } from 'react-native';

import type { CycleProgression, WeekKind } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet } from '@/components/ui/sheet';
import { Stepper } from '@/components/ui/stepper';
import { Surface } from '@/components/ui/surface';
import { ValueCell } from '@/components/ui/value-cell';
import { KIND_LABEL, KINDS } from '@/domain/planner';
import { weeksText } from '@/domain/program';
import { createStyles, spacing } from '@/theme';

type Mode = CycleProgression['mode'];
const MODES = [
  { value: 'reps', label: 'Reps' },
  { value: 'weight', label: 'Weight' },
  { value: 'percent', label: '% of 1RM' },
] as const;

const HELP: Record<WeekKind, string> = {
  normal: 'Repeats the weight and reps you reached.',
  load: 'The hard weeks of the mesocycle.',
  deload: 'Less work, to recover.',
};

/** La primera fila: lo único que cambia de un modo a otro. */
function firstRow({ mode, stepReps, stepKg, deloadLoadPct, cycle }: CycleProgression): Record<WeekKind, string> {
  if (mode === 'percent') return { normal: `${cycle.normal.pct}%`, load: `${cycle.load.pct}%`, deload: `${cycle.deload.pct}%` };
  return mode === 'reps' ? { normal: 'Same', load: `+${stepReps}`, deload: 'Same' } : { normal: 'Same', load: `+${stepKg} kg`, deload: `−${deloadLoadPct}%` };
}

function note({ mode, stepKg, stepWeeks, deloadLoadPct, cycle }: CycleProgression): string {
  if (mode === 'percent') return `${cycle.load.pctStep ? `Each extra load week adds ${cycle.load.pctStep}%. ` : ''}Exercises of 12 reps or more go up in reps instead.`;
  if (mode === 'reps') return `After ${weeksText(stepWeeks)} at one weight, it goes up ${stepKg} kg and the reps start again. In a deload, ${deloadLoadPct}% less weight.`;
  return `Each load week goes up ${stepKg} kg. Light exercises wait until the jump is realistic.`;
}

/** Cómo funciona cada tipo de semana: qué sube en las de carga y, por tipo, peso o reps, sets y RIR. */
export function WeekTypes({ value, onChange }: { value: CycleProgression; onChange: (value: CycleProgression) => void }) {
  const styles = useStyles();
  const [open, setOpen] = useState<WeekKind | null>(null);
  const first = firstRow(value);
  const rows = [
    { label: { reps: 'Reps', weight: 'Weight', percent: '% of 1RM' }[value.mode], values: first },
    { label: 'Sets', values: Object.fromEntries(KINDS.map((k) => [k, `${value.cycle[k].setsPct}%`])) as Record<WeekKind, string> },
    { label: 'RIR', values: Object.fromEntries(KINDS.map((k) => [k, String(value.cycle[k].rir)])) as Record<WeekKind, string> },
  ];
  return (
    <Surface padded={false} style={styles.card}>
      <AppText variant="label" color="textMuted">
        What goes up in a load week
      </AppText>
      <SegmentedControl options={MODES} value={value.mode} onChange={(mode: Mode) => onChange({ ...value, mode })} accessibilityLabel="What goes up in a load week" />
      <View style={styles.table}>
        <View style={styles.row}>
          <View style={styles.label} />
          {KINDS.map((k) => (
            <AppText key={k} variant="label" maxFontSizeMultiplier={1.2} style={styles.head}>
              {KIND_LABEL[k]}
            </AppText>
          ))}
        </View>
        {rows.map((r) => (
          <View key={r.label} style={styles.row}>
            <AppText variant="label" maxFontSizeMultiplier={1.2} style={styles.label}>
              {r.label}
            </AppText>
            {KINDS.map((k) => (
              <ValueCell key={k} value={r.values[k]} accessibilityLabel={`${KIND_LABEL[k]} week, ${r.label}`} onPress={() => setOpen(k)} />
            ))}
          </View>
        ))}
      </View>
      <AppText variant="secondary" color="textMuted">
        {`${note(value)} Sets are a percentage of the sets in your routine.`}
      </AppText>
      {open ? <WeekTypeSheet kind={open} value={value} onChange={onChange} onClose={() => setOpen(null)} /> : null}
    </Surface>
  );
}

const plus = (n: number, by: number, min: number, max: number) => (n + by >= min && n + by <= max ? n + by : null);

/** Los números de un tipo de semana. Solo aparecen los del modo elegido. */
function WeekTypeSheet({ kind, value, onChange, onClose }: { kind: WeekKind; value: CycleProgression; onChange: (value: CycleProgression) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const { mode, cycle } = draft;
  const type = cycle[kind];
  const rule = (field: 'stepReps' | 'stepWeeks' | 'stepKg' | 'deloadLoadPct', by: number, min: number, max: number) => {
    const next = plus(draft[field], by, min, max);
    return next == null ? undefined : () => setDraft({ ...draft, [field]: next });
  };
  const own = (field: 'setsPct' | 'rir' | 'pct', by: number, min: number, max: number) => {
    const next = plus(type[field], by, min, max);
    return next == null ? undefined : () => setDraft({ ...draft, cycle: { ...cycle, [kind]: { ...type, [field]: next } } });
  };
  const step = (by: number) => {
    const next = plus(cycle.load.pctStep, by, 0, 10);
    return next == null ? undefined : () => setDraft({ ...draft, cycle: { ...cycle, load: { ...cycle.load, pctStep: next } } });
  };
  const kg = <Stepper label={mode === 'reps' ? 'Then add weight' : 'Add weight'} hint={mode === 'reps' ? 'And the reps start again' : 'Each load week'} value={`${draft.stepKg} kg`} onDecrease={rule('stepKg', -1.25, 1.25, 20)} onIncrease={rule('stepKg', 1.25, 1.25, 20)} />;
  return (
    <Sheet onClose={onClose}>
      <SectionHeader title={`${KIND_LABEL[kind]} week`} subtitle={HELP[kind]} />
      {mode === 'percent' ? <Stepper label="% of 1RM" value={`${type.pct}%`} onDecrease={own('pct', -2.5, 30, 100)} onIncrease={own('pct', 2.5, 30, 100)} /> : null}
      {mode === 'percent' && kind === 'load' ? <Stepper label="Then add" hint="Each extra load week" value={`${cycle.load.pctStep}%`} onDecrease={step(-0.5)} onIncrease={step(0.5)} /> : null}
      {mode === 'reps' && kind === 'load' ? (
        <>
          <Stepper label="Add reps" hint="Each load week" value={`+${draft.stepReps}`} onDecrease={rule('stepReps', -1, 1, 5)} onIncrease={rule('stepReps', 1, 1, 5)} />
          <Stepper label="Time at one weight" value={weeksText(draft.stepWeeks)} onDecrease={rule('stepWeeks', -1, 1, 8)} onIncrease={rule('stepWeeks', 1, 1, 8)} />
        </>
      ) : null}
      {mode !== 'percent' && kind === 'load' ? kg : null}
      {mode !== 'percent' && kind === 'deload' ? <Stepper label="Less weight" value={`−${draft.deloadLoadPct}%`} onDecrease={rule('deloadLoadPct', -5, 0, 50)} onIncrease={rule('deloadLoadPct', 5, 0, 50)} /> : null}
      <Stepper label="Sets" hint="100% is your routine" value={`${type.setsPct}%`} onDecrease={own('setsPct', -10, 10, 200)} onIncrease={own('setsPct', 10, 10, 200)} />
      <Stepper label="RIR" hint="Reps left before failure" value={String(type.rir)} onDecrease={own('rir', -1, 0, 10)} onIncrease={own('rir', 1, 0, 10)} />
      <Button
        label="Save"
        onPress={() => {
          onChange(draft);
          onClose();
        }}
      />
    </Sheet>
  );
}

const useStyles = createStyles(() => ({
  card: { padding: spacing.sm, gap: spacing.sm },
  table: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { flex: 0.95 },
  head: { flex: 1, textAlign: 'center' },
}));
