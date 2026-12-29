import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { ProgramPreview, WeekSummary } from '@/api/programs';
import { Icon } from '@/components/icons/icon';
import { KindEditor } from '@/components/program/kind-editor';
import { MesocycleStepper } from '@/components/program/mesocycle-stepper';
import { AppText } from '@/components/ui/app-text';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Surface } from '@/components/ui/surface';
import { ValueCell } from '@/components/ui/value-cell';
import { weekday } from '@/domain/format';
import { editedFields, KIND_LABEL, KINDS, type DraftEdit, type EditedField } from '@/domain/planner';
import { formatSetReps, prescription, weekRange } from '@/domain/program';
import { weightUnit } from '@/domain/units';
import { sameTargets, type KindWeek } from '@/domain/week-kinds';
import { borderWidth, createStyles, minTouchTarget, radius, spacing, useTheme } from '@/theme';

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
  edits: DraftEdit[];
  onEdits: (edits: DraftEdit[]) => void;
}

/** Los valores de una semana que se pueden tocar; `null` si el ejercicio no los usa. */
const valuesOf = (w: WeekSummary): Record<EditedField, string | null> => ({ sets: String(w.sets), kg: w.kg == null ? null : `${w.kg} ${weightUnit()}`, reps: formatSetReps(w.setReps) || null, rir: w.rir == null ? null : String(w.rir) });
const SPOKEN: Record<EditedField, string> = { sets: 'sets', kg: 'weight', reps: 'reps', rir: 'RIR' };

/** Paso 3: el programa entero, semana a semana, antes de crearlo. */
export function WeeksStep(props: WeeksStepProps) {
  const [view, setView] = useState<'week' | 'exercise'>('week');
  return (
    <>
      <SegmentedControl options={VIEWS} value={view} onChange={setView} accessibilityLabel="How to see the weeks" />
      {view === 'week' ? <ByWeek {...props} /> : <ByExercise {...props} />}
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
              const touched = e.plannedTargets != null && !sameTargets(e.targets[at], e.plannedTargets[at]);
              const text = { ...values, sets: `${values.sets} ${values.sets === '1' ? 'set' : 'sets'}`, rir: values.rir && `RIR ${values.rir}` };
              return (
                <View key={e.position} style={styles.exercise}>
                  <View style={styles.line}>
                    <AppText variant="bodyStrong" style={styles.flex}>
                      {e.title}
                    </AppText>
                    {touched ? (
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

/** La rutina con sus ejercicios, como en Hevy, y los sets de cada tipo de semana. Un ejercicio abierto a la vez. */
function ByExercise({ preview, week, edits, onEdits }: WeeksStepProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [chosen, setBlock] = useState(0);
  const [open, setOpen] = useState<string | null>(() => preview.exercises[0] && `${preview.exercises[0].routineId}/0`);
  const count = preview.weeks[preview.weeks.length - 1].mesocycle + 1;
  const block = Math.min(chosen, count - 1);
  const own = preview.weeks.filter((w) => w.mesocycle === block);
  return (
    <>
      <MesocycleStepper names={Array.from({ length: count }, (_, i) => `Mesocycle ${i + 1}`)} value={block} detail={weekRange(own[0].week, own.length)} onChange={setBlock} />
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
              const key = `${r.id}/${e.position}`;
              const expanded = open === key;
              const weeksOf = (targets: PreviewExercise['targets']): KindWeek[] => preview.weeks.map((w, i) => ({ week: w.week, block: w.mesocycle, kind: w.kind, targets: targets[i], climb: e.climbs[i] }));
              const lines = KINDS.flatMap((kind) => {
                const at = own.filter((w) => w.kind === kind).map((w) => w.week - 1);
                return at.length ? [{ kind, text: prescription(e.weeks[at[0]]), edited: at.some((i) => e.plannedTargets != null && !sameTargets(e.targets[i], e.plannedTargets[i])) }] : [];
              });
              return (
                <View key={key} style={styles.exercise}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={[e.title, ...(expanded ? [] : lines.map((l) => `${KIND_LABEL[l.kind]}: ${l.text}${l.edited ? ', edited' : ''}`))].join('. ')}
                    accessibilityState={{ expanded }}
                    aria-expanded={expanded}
                    onPress={() => setOpen(expanded ? null : key)}
                    style={({ pressed }) => [styles.head, pressed && styles.pressed]}
                  >
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong" color={expanded ? 'primary' : 'textPrimary'}>
                        {e.title}
                      </AppText>
                      {expanded
                        ? null
                        : lines.map((l) => (
                            <View key={l.kind} style={styles.line}>
                              <AppText variant="secondary" color="textMuted" style={styles.label}>
                                {KIND_LABEL[l.kind]}
                              </AppText>
                              <AppText variant="secondary" color={l.edited ? 'warning' : 'textPrimary'} style={styles.flex}>
                                {l.text}
                              </AppText>
                            </View>
                          ))}
                    </View>
                    <Icon name={expanded ? 'chevronDown' : 'chevronRight'} size={20} color={colors.textPrimary} />
                  </Pressable>
                  {expanded ? (
                    <View style={styles.editor}>
                      <KindEditor exercise={e} weeks={weeksOf(e.targets)} planned={weeksOf(e.plannedTargets ?? e.targets)} block={block} from={1} edits={edits} onEdits={onEdits} />
                    </View>
                  ) : null}
                </View>
              );
            })}
        </Surface>
      ))}
    </>
  );
}

const useStyles = createStyles((t) => ({
  flex: { flex: 1 },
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
  head: { minHeight: minTouchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { width: 56 },
  editor: { gap: spacing.sm },
}));
