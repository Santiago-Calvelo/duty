import { useState } from 'react';
import { View } from 'react-native';

import type { Cycle, CycleProgression, WeekKind } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet } from '@/components/ui/sheet';
import { Stepper } from '@/components/ui/stepper';
import { Surface } from '@/components/ui/surface';
import { ValueCell } from '@/components/ui/value-cell';
import { KIND_LABEL, KINDS, MAX_SETS_CHANGE, maxReps, rulesProblem, signed, withMode } from '@/domain/planner';
import { minStep, weightUnit } from '@/domain/units';
import { borderWidth, createStyles, minTouchTarget, radius, spacing } from '@/theme';

type Mode = CycleProgression['mode'];
const MODES = [
  { value: 'reps', label: 'Reps' },
  { value: 'weight', label: 'Weight' },
  { value: 'percent', label: '% of 1RM' },
] as const;

const HELP: Record<WeekKind, string> = {
  normal: 'The weight and reps the mesocycle starts with.',
  load: 'The hard weeks of the mesocycle.',
  deload: 'Less work, to recover.',
};

type Row = { label: string; values: Record<WeekKind, string>; /** Sale de las otras filas: no se toca. */ derived?: boolean };
const row = (label: string, value: (kind: WeekKind) => string, derived = false): Row => ({ label, values: { normal: value('normal'), load: value('load'), deload: value('deload') }, derived });

const changeText = (n: number) => (n ? signed(n) : 'Same');

/** Las filas de cada modo. Lo que no está en la tabla no cambia: en `reps`, el peso. */
function rowsOf({ mode, stepKg, deloadLoadPct, cycle }: CycleProgression): Row[] {
  const reps = row('Reps', (k) => changeText(k === 'normal' ? 0 : (cycle[k].reps ?? 0)));
  const sets = row('Sets', (k) => changeText(cycle[k].sets));
  const rir = row('RIR', (k) => String(cycle[k].rir));
  if (mode === 'reps') return [reps, sets, rir];
  if (mode === 'weight') return [row('Weight', (k) => ({ normal: 'Same', load: `+${stepKg} ${weightUnit()}`, deload: deloadLoadPct ? `−${deloadLoadPct}%` : 'Same' })[k]), reps, sets, rir];
  return [row('% of 1RM', (k) => `${cycle[k].pct}%`), rir, row('Max. reps', (k) => String(maxReps(cycle[k].pct, cycle[k].rir)), true), sets];
}

const NOTE: Record<Mode, string> = {
  reps: 'The weight stays the same during the mesocycle. The next one starts with more weight and your first reps.',
  weight: 'With more weight, the reps stay the same or go down. If a jump is too big for an exercise, the weight waits and its reps go up.',
  percent: 'Max. reps comes from the two rows above. If your routine asks for fewer, Duty keeps yours.',
};

/** Cómo funciona cada tipo de semana: qué sube en las de carga y, por tipo, peso o reps, sets y RIR. */
export function WeekTypes({ value, onChange }: { value: CycleProgression; onChange: (value: CycleProgression) => void }) {
  const styles = useStyles();
  const [open, setOpen] = useState<WeekKind | null>(null);
  const rows = rowsOf(value);
  return (
    <Surface padded={false} style={styles.card}>
      <AppText variant="label" color="textMuted">
        What goes up in a load week
      </AppText>
      <SegmentedControl options={MODES} value={value.mode} onChange={(mode: Mode) => onChange(withMode(value, mode))} accessibilityLabel="What goes up in a load week" />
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
            {KINDS.map((k) =>
              r.derived ? (
                <View key={k} accessible accessibilityLabel={`${KIND_LABEL[k]} week, ${r.label}: ${r.values[k]}`} style={styles.derived}>
                  <AppText variant="data" color="textMuted" maxFontSizeMultiplier={1.2}>
                    {r.values[k]}
                  </AppText>
                </View>
              ) : (
                <ValueCell key={k} value={r.values[k]} accessibilityLabel={`${KIND_LABEL[k]} week, ${r.label}`} onPress={() => setOpen(k)} />
              ),
            )}
          </View>
        ))}
      </View>
      <AppText variant="secondary" color="textMuted">
        {`${NOTE[value.mode]} Sets are compared with your routine, and each exercise keeps at least one.`}
      </AppText>
      {open ? <WeekTypeSheet kind={open} value={value} onChange={onChange} onClose={() => setOpen(null)} /> : null}
    </Surface>
  );
}

/** Los números de un tipo de semana. Solo aparecen los del modo elegido, y cada botón se frena donde las reglas dejan de tener sentido. */
function WeekTypeSheet({ kind, value, onChange, onClose }: { kind: WeekKind; value: CycleProgression; onChange: (value: CycleProgression) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const { mode, cycle } = draft;
  const type = cycle[kind];
  const patch = (change: Partial<Cycle['load']>): CycleProgression => ({ ...draft, cycle: { ...cycle, [kind]: { ...type, ...change } } });
  /** Un dato con sus topes. Si lo frena una regla, dice cuál en lugar de la ayuda. */
  const stepper = (label: string, hint: string | undefined, now: number, by: number, [min, max]: [number, number], text: (n: number) => string, next: (n: number) => CycleProgression, typed = false) => {
    const why = (n: number) => (n < min || n > max ? null : rulesProblem(next(n)));
    const move = (n: number) => (n < min || n > max || why(n) ? undefined : () => setDraft(next(n)));
    return <Stepper label={label} hint={why(now + by) ?? why(now - by) ?? hint} value={text(now)} onDecrease={move(now - by)} onIncrease={move(now + by)} type={typed ? { value: now, min, max, decimal: true, onType: (n) => move(n)?.() } : undefined} />;
  };
  const percent = (n: number) => `${n}%`;
  const reps = type.reps ?? 0;
  const sets = stepper('Sets', 'Compared with your routine', type.sets, 1, [-MAX_SETS_CHANGE, MAX_SETS_CHANGE], changeText, (n) => patch({ sets: n }));
  const rir = stepper('RIR', 'Reps left before failure', type.rir, 1, [0, 10], String, (n) => patch({ rir: n }));
  return (
    <Sheet onClose={onClose}>
      <SectionHeader title={`${KIND_LABEL[kind]} week`} subtitle={HELP[kind]} />
      {mode === 'percent' ? (
        <>
          {stepper('% of 1RM', undefined, type.pct, 2.5, [30, 100], percent, (pct) => patch({ pct }))}
          {kind === 'load' ? stepper('Then add', 'Each extra load week', cycle.load.pctStep, 0.5, [0, 10], percent, (pctStep) => patch({ pctStep })) : null}
          {rir}
          <AppText variant="secondary" color="textMuted" accessibilityLiveRegion="polite">
            {`That leaves up to ${maxReps(type.pct, type.rir)} ${maxReps(type.pct, type.rir) === 1 ? 'rep' : 'reps'} in each set.`}
          </AppText>
          {sets}
        </>
      ) : (
        <>
          {mode === 'weight' && kind === 'load' ? stepper('Add weight', 'Each load week', draft.stepKg, weightUnit() === 'lbs' ? 2.5 : 0.5, [minStep(), weightUnit() === 'lbs' ? 45 : 20], (n) => `${n} ${weightUnit()}`, (stepKg) => ({ ...draft, stepKg }), true) : null}
          {mode === 'weight' && kind === 'deload' ? stepper('Less weight', undefined, draft.deloadLoadPct, 5, [0, 50], (n) => (n ? `−${n}%` : 'Same'), (deloadLoadPct) => ({ ...draft, deloadLoadPct })) : null}
          {kind === 'load' ? stepper('Reps', mode === 'reps' ? 'Each load week' : 'Compared with your routine', reps, 1, [-5, 5], changeText, (n) => patch({ reps: n })) : null}
          {kind === 'deload' ? stepper('Reps', 'Compared with your routine', reps, 1, [-10, 10], changeText, (n) => patch({ reps: n })) : null}
          {sets}
          {rir}
        </>
      )}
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

const useStyles = createStyles((t) => ({
  card: { padding: spacing.sm, gap: spacing.sm },
  table: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { flex: 0.95 },
  head: { flex: 1, textAlign: 'center' },
  derived: { flex: 1, minHeight: minTouchTarget, borderRadius: radius.sm, borderWidth: borderWidth.hairline, borderStyle: 'dashed', borderColor: t.colors.border, alignItems: 'center', justifyContent: 'center' },
}));
