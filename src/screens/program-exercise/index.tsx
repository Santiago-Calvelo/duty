import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { UnauthorizedError } from '@/api/client';
import { editExercise, getExercise, type ExercisePlan, type ExerciseWeek, type WeekEdit } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';
import { AppHeader } from '@/components/ui/app-header';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { weekAxisLabel } from '@/domain/format';
import { formatSetReps, parseNumber, parseReps, programToday } from '@/domain/program';
import { defaultStep, minStep, weightUnit } from '@/domain/units';
import { useApiData } from '@/hooks/use-api-data';
import { spacing } from '@/theme';

type Field = 'sets' | 'kg' | 'reps' | 'rir';
type Draft = Record<number, Partial<Record<Field, string>>>;

const COLUMNS: { field: Field; label: string; spoken: string }[] = [
  { field: 'sets', label: 'SETS', spoken: 'sets' },
  { field: 'kg', get label() { return weightUnit().toUpperCase(); }, get spoken() { return `weight in ${weightUnit()}`; } },
  { field: 'reps', label: 'REPS', spoken: 'reps' },
  { field: 'rir', label: 'RIR', spoken: 'reps in reserve' },
];
const NO_LOAD = ['reps_only', 'duration', 'distance_duration'];
const NO_REPS = ['duration', 'weight_duration', 'distance_duration', 'short_distance_weight'];

const saved = (w: ExerciseWeek): Record<Field, string> => ({
  sets: String(w.sets),
  kg: w.kg == null ? '' : String(w.kg),
  reps: formatSetReps(w.setReps),
  rir: w.rir == null ? '' : String(w.rir),
});

/** Lo que cambió en un campo; `undefined` si lo escrito no es válido. */
function toEdit(field: Field, text: string): Partial<WeekEdit> | undefined {
  if (field === 'reps') {
    const reps = parseReps(text);
    return reps === undefined || (reps && reps.max > 500) ? undefined : { repsMin: reps?.min ?? null, repsMax: reps?.max ?? null };
  }
  const n = parseNumber(text);
  if (n === undefined) return undefined;
  if (field === 'sets') return n != null && Number.isInteger(n) && n >= 1 && n <= 20 ? { sets: n } : undefined;
  if (field === 'kg') return n == null || n <= 1000 ? { kg: n } : undefined;
  return n == null || n <= 10 ? { rir: n } : undefined;
}

export interface ProgramExerciseScreenProps {
  programId: string;
  routineId: string;
  position: number;
}

/** Un ejercicio a lo largo del programa: cuándo sube el peso, qué RIR y cuántas reps y sets se esperan cada semana. */
export function ProgramExerciseScreen({ programId, routineId, position }: ProgramExerciseScreenProps) {
  const router = useRouter();
  const { data: plan, failed, reload } = useApiData(useCallback(() => getExercise(programId, routineId, position), [programId, routineId, position]));
  const goBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/programs/[programId]', params: { programId } }));

  return (
    <Screen includeBottomInset header={<AppHeader variant="detail" title={plan?.title ?? 'Exercise'} subtitle={plan?.routine} onBack={goBack} />}>
      {plan ? (
        <Editor plan={plan} save={(body) => editExercise(programId, routineId, position, body).then(reload)} />
      ) : failed ? (
        <UnavailableState icon="info" title="Could not open the exercise" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
    </Screen>
  );
}

function Editor({ plan, save }: { plan: ExercisePlan; save: (body: Parameters<typeof editExercise>[3]) => Promise<unknown> }) {
  const { signOut } = useAuth();
  const [draft, setDraft] = useState<Draft>({});
  const [step, setStep] = useState('');
  const [max, setMax] = useState<string | null>(null);
  const [busy, setBusy] = useState<'weeks' | 'step' | 'max' | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const current = programToday(plan.startDate, new Date()).week;
  const from = Math.max(current, 1);
  const hasLoad = !NO_LOAD.includes(plan.type ?? '');
  const assisted = plan.type === 'bodyweight_assisted_reps';
  const hasReps = !NO_REPS.includes(plan.type ?? '');
  const columns = COLUMNS.filter((c) => (c.field === 'kg' ? hasLoad : c.field === 'reps' || c.field === 'rir' ? hasReps : true));

  let invalid = false;
  const edits: WeekEdit[] = [];
  for (const w of plan.weeks) {
    const changed = Object.entries(draft[w.week] ?? {}).filter(([field, text]) => text !== saved(w)[field as Field]) as [Field, string][];
    const parsed = changed.map(([field, text]) => toEdit(field, text));
    if (parsed.includes(undefined)) invalid = true;
    if (changed.length) edits.push(Object.assign({ week: w.week }, ...parsed));
  }
  const stepKg = parseNumber(step);
  const stepValid = stepKg != null && stepKg >= minStep() && stepKg <= 50;
  const { oneRepMax } = plan;
  const maxText = max ?? (oneRepMax ? String(oneRepMax.kg) : '');
  const maxKg = parseNumber(maxText);
  const maxValid = maxKg != null && maxKg >= 1 && maxKg <= 1000;
  const mixedReps = plan.weeks.find((w) => saved(w).reps.includes('×'));
  const percent = plan.weeks.some((w) => w.mode === 'percent' && w.week >= from);

  const run = async (kind: 'weeks' | 'step' | 'max', body: Parameters<typeof save>[0], done: string) => {
    setBusy(kind);
    setMessage(null);
    try {
      await save(body);
      setDraft({});
      setMax(null);
      setMessage({ text: done, error: false });
    } catch (err) {
      if (err instanceof UnauthorizedError) signOut();
      else setMessage({ text: 'Could not save. Check your connection and try again.', error: true });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {oneRepMax ? (
        <Surface style={styles.card}>
          <SectionHeader
            title={oneRepMax.estimated ? 'Estimated 1RM' : 'Your 1RM'}
            subtitle={`${oneRepMax.estimated ? 'Calculated from your routine. Enter yours if you know it.' : 'Used wherever you train this exercise.'}${percent ? ` Saving recalculates the % weeks from week ${from}.` : ''}`}
          />
          <View style={styles.step}>
            <TextField label={`1RM, ${weightUnit()}`} value={maxText} onChangeText={setMax} inputMode="decimal" selectTextOnFocus invalid={!maxValid} style={styles.flex} />
            <Button
              label="Save 1RM"
              variant="secondary"
              loading={busy === 'max'}
              disabled={busy != null || edits.length > 0 || !maxValid || (maxKg === oneRepMax.kg && !oneRepMax.estimated)}
              onPress={() => run('max', { fromWeek: from, oneRepMaxKg: maxKg! }, percent ? 'Weights recalculated.' : '1RM saved.')}
            />
          </View>
        </Surface>
      ) : null}
      {hasLoad && plan.weeks.some((w) => w.raise && w.week > from) ? (
        <Surface style={styles.card}>
          <SectionHeader title={assisted ? 'Reduction of assistance' : 'Weight increase'} subtitle={`Recalculates the weights after week ${from}. Deload weeks stay lighter.`} />
          <View style={styles.step}>
            <TextField label={`${weightUnit() === 'lbs' ? 'Lbs' : 'Kg'} per jump`} value={step} onChangeText={setStep} inputMode="decimal" placeholder={String(defaultStep())} invalid={stepKg === undefined || (stepKg != null && !stepValid)} style={styles.flex} />
            <Button
              label="Apply"
              variant="secondary"
              loading={busy === 'step'}
              disabled={busy != null || edits.length > 0 || !stepValid}
              onPress={() => run('step', { fromWeek: from, stepKg: stepKg! }, 'Weights recalculated.')}
            />
          </View>
        </Surface>
      ) : null}

      <Surface style={styles.card}>
        <SectionHeader title="Week by week" subtitle={`${hasLoad ? 'Weight of the heaviest work set. The others move by the same amount.' : 'Work sets only.'}${oneRepMax ? ' The % is of your 1RM.' : ''}${mixedReps ? ` Reps like ${saved(mixedReps).reps} change from set to set; a new value applies to all of them.` : ''}`} />
        <View style={styles.row} aria-hidden>
          <View style={styles.week} />
          {columns.map((c) => (
            <AppText key={c.field} variant="secondary" color="textMuted" style={styles.heading}>
              {c.label}
            </AppText>
          ))}
        </View>
        {plan.weeks.map((w, i) => (
          <View key={w.week} style={styles.weekGroup}>
            {w.mesocycle !== plan.weeks[i - 1]?.mesocycle ? (
              <AppText variant="secondaryStrong" color="highlight">
                {w.mesocycle}
              </AppText>
            ) : null}
            <View style={styles.row}>
              <View style={styles.week}>
                <AppText variant="dataStrong" color={w.week === current ? 'highlight' : 'textPrimary'}>
                  {weekAxisLabel(w.week)}
                </AppText>
                {oneRepMax && w.kg != null ? (
                  <AppText variant="secondary" color="textMuted" style={styles.tag} accessibilityLabel={`${Math.round((w.kg / oneRepMax.kg) * 100)}% of 1RM`}>
                    {`${Math.round((w.kg / oneRepMax.kg) * 100)}%`}
                  </AppText>
                ) : null}
                {w.deload || w.week === current ? (
                  <AppText variant="secondary" color="textMuted" style={styles.tag}>
                    {w.deload ? 'Deload' : 'Now'}
                  </AppText>
                ) : null}
              </View>
              {columns.map((c) => {
                const text = draft[w.week]?.[c.field] ?? saved(w)[c.field];
                return (
                  <TextField
                    key={c.field}
                    label={`Week ${w.week}, ${c.spoken}`}
                    hideLabel
                    compact
                    // RN-09: lo que ya pasó no se reescribe.
                    editable={w.week >= current && busy == null}
                    inputMode={c.field === 'reps' ? 'text' : 'decimal'}
                    selectTextOnFocus
                    placeholder="–"
                    value={text}
                    invalid={text !== saved(w)[c.field] && toEdit(c.field, text) === undefined}
                    onChangeText={(value) => {
                      setMessage(null);
                      setDraft((d) => ({ ...d, [w.week]: { ...d[w.week], [c.field]: value } }));
                    }}
                    style={styles.flex}
                  />
                );
              })}
            </View>
          </View>
        ))}
        {message ? (
          <AppText variant="secondary" color={message.error ? 'error' : 'success'} accessibilityLiveRegion="polite">
            {message.text}
          </AppText>
        ) : null}
        <Button label="Save changes" loading={busy === 'weeks'} disabled={busy != null || invalid || edits.length === 0} onPress={() => run('weeks', { weeks: edits }, 'Saved.')} />
      </Surface>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  flex: { flex: 1 },
  step: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  weekGroup: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  week: { width: 52 },
  tag: { fontSize: 12, lineHeight: 16 },
  heading: { flex: 1, textAlign: 'center' },
});
