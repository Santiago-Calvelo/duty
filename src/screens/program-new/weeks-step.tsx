import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { ProgramPreview, WeekSummary } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Surface } from '@/components/ui/surface';
import { ValueCell } from '@/components/ui/value-cell';
import { weekday } from '@/domain/format';
import { editedFields, KIND_LABEL, type EditedField } from '@/domain/planner';
import { formatSetReps } from '@/domain/program';
import { weightUnit } from '@/domain/units';
import { borderWidth, createStyles, radius, spacing } from '@/theme';

import type { WeekPlan } from './days-panel';

const VIEWS = [
  { value: 'week', label: 'By week' },
  { value: 'exercise', label: 'By exercise' },
] as const;

export type PreviewExercise = ProgramPreview['exercises'][number];

export interface WeeksStepProps {
  preview: ProgramPreview;
  week: WeekPlan;
  /** `index`: la semana, desde 0. */
  onEdit: (exercise: PreviewExercise, index: number) => void;
}

/** Los valores de una semana que se pueden tocar; `null` si el ejercicio no los usa. */
const valuesOf = (w: WeekSummary): Record<EditedField, string | null> => ({ sets: String(w.sets), kg: w.kg == null ? null : `${w.kg} ${weightUnit()}`, reps: formatSetReps(w.setReps) || null, rir: w.rir == null ? null : String(w.rir) });
const SPOKEN: Record<EditedField, string> = { sets: 'sets', kg: 'weight', reps: 'reps', rir: 'RIR' };

/** Paso 3: el programa entero, semana a semana, antes de crearlo. */
export function WeeksStep({ preview, week, onEdit }: WeeksStepProps) {
  const [view, setView] = useState<'week' | 'exercise'>('week');
  return (
    <>
      <SegmentedControl options={VIEWS} value={view} onChange={setView} accessibilityLabel="How to see the weeks" />
      {view === 'week' ? <ByWeek preview={preview} week={week} onEdit={onEdit} /> : <ByExercise preview={preview} week={week} onEdit={onEdit} />}
    </>
  );
}

function ByWeek({ preview, week, onEdit }: WeeksStepProps) {
  const styles = useStyles();
  const [index, setIndex] = useState(0);
  const current = preview.weeks[Math.min(index, preview.weeks.length - 1)];
  const at = current.week - 1;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent} accessibilityRole="tablist" accessibilityLabel="Week">
        {preview.weeks.map((w, i) => {
          const selected = w === current;
          const color = selected ? 'textOnPrimary' : 'textPrimary';
          return (
            <Pressable key={w.week} accessibilityRole="tab" accessibilityLabel={`Week ${w.week}, ${KIND_LABEL[w.kind]}`} accessibilityState={{ selected }} aria-selected={selected} onPress={() => setIndex(i)} style={({ pressed }) => [styles.week, w.deload && styles.deload, selected && styles.selected, pressed && styles.pressed]}>
              <AppText variant="dataStrong" color={color} maxFontSizeMultiplier={1.2}>
                {w.week}
              </AppText>
              <AppText variant="secondary" color={selected ? color : 'textMuted'} maxFontSizeMultiplier={1.1} style={styles.kind}>
                {KIND_LABEL[w.kind]}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
      <SectionHeader title={`Week ${current.week}, ${KIND_LABEL[current.kind].toLowerCase()}`} subtitle={`Mesocycle ${current.mesocycle + 1}, ${current.plannedSets} sets in total. Tap any value to change it.`} />
      {week.picked.map((r) => (
        <Surface key={r.id}>
          <SectionHeader
            title={r.title}
            trailing={
              <AppText variant="secondary" color="textMuted">
                {(week.days[r.id] ?? []).map(weekday).join(', ')}
              </AppText>
            }
          />
          {preview.exercises
            .filter((e) => e.routineId === r.id)
            .map((e) => {
              const values = valuesOf(e.weeks[at]);
              const edited = editedFields(e.weeks[at], e.planned?.[at]);
              const text = { ...values, sets: `${values.sets} ${values.sets === '1' ? 'set' : 'sets'}`, rir: values.rir && `RIR ${values.rir}` };
              return (
                <View key={e.position} style={styles.exercise}>
                  <View style={styles.line}>
                    <AppText variant="bodyStrong" style={styles.flex}>
                      {e.title}
                    </AppText>
                    {edited.length ? (
                      <AppText variant="secondaryStrong" color="warning">
                        Edited
                      </AppText>
                    ) : null}
                  </View>
                  <View style={styles.cells}>
                    {(['sets', 'kg', 'reps', 'rir'] as const).map((f) => (text[f] == null ? null : <ValueCell key={f} value={text[f]} accessibilityLabel={`${e.title}, ${SPOKEN[f]}`} edited={edited.includes(f)} onPress={() => onEdit(e, at)} style={CELL[f]} />))}
                  </View>
                </View>
              );
            })}
        </Surface>
      ))}
    </>
  );
}

// Con estos anchos, `82.5 kg` entra en una línea a 320 px.
const CELL: Record<EditedField, { flex: number }> = { sets: { flex: 0.95 }, kg: { flex: 1.25 }, reps: { flex: 1.05 }, rir: { flex: 0.9 } };

const COLUMNS = [
  { field: 'sets', label: 'Sets' },
  { field: 'kg', get label() { return weightUnit() === 'lbs' ? 'Lbs' : 'Kg'; } },
  { field: 'reps', label: 'Reps' },
  { field: 'rir', label: 'RIR' },
] as const;

function ByExercise({ preview, week, onEdit }: WeeksStepProps) {
  const styles = useStyles();
  const [selected, setSelected] = useState(0);
  const [open, setOpen] = useState(false);
  const exercise = preview.exercises[selected] ?? preview.exercises[0];
  const place = (e: PreviewExercise) => `${week.picked.find((r) => r.id === e.routineId)?.title ?? ''}, ${(week.days[e.routineId] ?? []).map(weekday).join(', ')}`;
  const weeks = exercise.weeks.map(valuesOf);
  const columns = COLUMNS.filter((c) => weeks.some((w) => w[c.field] != null));
  return (
    <>
      <View style={styles.list}>
        <ListRow icon="dumbbell" title={exercise.title} lines={[place(exercise)]} end={open ? 'chevronDown' : 'chevronRight'} expanded={open} accessibilityHint="Shows the other exercises" onPress={() => setOpen(!open)} />
        {open
          ? preview.exercises.map((e, i) => (
              <ListRow
                key={i}
                role="radio"
                selected={e === exercise}
                end={e === exercise ? 'check' : undefined}
                title={e.title}
                lines={[place(e)]}
                onPress={() => {
                  setSelected(i);
                  setOpen(false);
                }}
              />
            ))
          : null}
      </View>
      <Surface padded={false} style={styles.table}>
        <View style={styles.cells}>
          <AppText variant="secondary" color="textMuted" style={styles.first}>
            Week
          </AppText>
          {columns.map((c) => (
            <AppText key={c.field} variant="secondary" color="textMuted" style={[styles.head, WIDTH[c.field]]}>
              {c.label}
            </AppText>
          ))}
        </View>
        {preview.weeks.map((w, i) => {
          const edited = editedFields(exercise.weeks[i], exercise.planned?.[i]);
          return (
            <View key={w.week} style={styles.cells}>
              <View style={styles.first}>
                <AppText variant="bodyStrong">{w.week}</AppText>
                <AppText variant="secondary" color="textMuted" maxFontSizeMultiplier={1.1} style={styles.kind}>
                  {KIND_LABEL[w.kind]}
                </AppText>
              </View>
              {columns.map((c) => (
                <ValueCell key={c.field} value={weeks[i][c.field]?.replace(` ${weightUnit()}`, '') ?? '–'} accessibilityLabel={`Week ${w.week}, ${SPOKEN[c.field]}`} edited={edited.includes(c.field)} onPress={() => onEdit(exercise, i)} style={WIDTH[c.field]} />
              ))}
            </View>
          );
        })}
      </Surface>
    </>
  );
}

const WIDTH: Record<EditedField, { flex: number }> = { sets: { flex: 0.7 }, kg: { flex: 1.35 }, reps: { flex: 1.2 }, rir: { flex: 0.7 } };

const useStyles = createStyles((t) => ({
  flex: { flex: 1 },
  list: { gap: spacing.xs },
  // Llega a los bordes de la pantalla: se ve que sigue.
  strip: { marginHorizontal: -spacing.md, flexGrow: 0 },
  stripContent: { gap: 6, paddingHorizontal: spacing.md },
  week: { width: 58, minHeight: 56, borderRadius: radius.md, borderWidth: borderWidth.hairline, borderColor: t.colors.border, backgroundColor: t.colors.controlFill, alignItems: 'center', justifyContent: 'center' },
  deload: { backgroundColor: 'transparent', borderColor: t.colors.borderStrong },
  selected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  pressed: { opacity: 0.85 },
  kind: { fontSize: 12, lineHeight: 16 },
  exercise: { gap: spacing.xs, paddingVertical: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border, marginTop: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cells: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  table: { padding: spacing.sm, gap: 6 },
  first: { width: 50 },
  head: { textAlign: 'center' },
}));
