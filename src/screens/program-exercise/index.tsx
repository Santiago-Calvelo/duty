import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { UnauthorizedError } from '@/api/client';
import { editExercise, getExercise, type ExercisePlan, tryKinds, type ExerciseWeek, type WeekEdit } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';
import { KindEditor } from '@/components/program/kind-editor';
import { MesocycleStepper } from '@/components/program/mesocycle-stepper';
import { AppHeader } from '@/components/ui/app-header';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { weekAxisLabel } from '@/domain/format';
import { numberEdits, type DraftEdit, type WeekPlace } from '@/domain/planner';
import { formatSetReps, parseNumber, parseReps, programToday, weekRange } from '@/domain/program';
import { defaultStep, minStep, weightUnit } from '@/domain/units';
import type { KindWeek } from '@/domain/week-kinds';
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

/** Lo que se abre desde los tipos de semana. */
type Part = 'weeks' | 'max';

/** Un ejercicio a lo largo del programa: sus sets por tipo de semana; y, semana a semana, el peso, las reps, los sets y el RIR. */
export function ProgramExerciseScreen({ programId, routineId, position }: ProgramExerciseScreenProps) {
  const router = useRouter();
  const { data: plan, failed, reload } = useApiData(useCallback(() => getExercise(programId, routineId, position), [programId, routineId, position]));
  const [part, setPart] = useState<Part | null>(null);
  const leave = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/programs/[programId]', params: { programId } }));

  useEffect(() => {
    if (!part) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setPart(null);
      return true;
    });
    return () => back.remove();
  }, [part]);

  const save: Save = (body) => editExercise(programId, routineId, position, body).then(reload);
  const header = (subtitle: string | undefined, onBack: () => void) => <AppHeader variant="detail" title={plan?.title ?? 'Exercise'} subtitle={subtitle} onBack={onBack} />;
  // Los programas anteriores a los tipos de semana solo tienen la tabla.
  const typed = plan?.weeks.every((w) => w.kind);
  if (plan && typed && !part) return <Kinds plan={plan} own={{ programId, routineId, position }} header={header(plan.routine, leave)} save={save} onOpen={setPart} />;
  return (
    <Screen includeBottomInset header={header(part === 'weeks' ? 'Week by week' : part === 'max' ? 'One-rep max' : plan?.routine, part ? () => setPart(null) : leave)}>
      {plan ? (
        <Editor plan={plan} part={part} save={save} />
      ) : failed ? (
        <UnavailableState icon="info" title="Could not open the exercise" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
    </Screen>
  );
}

type Save = (body: Parameters<typeof editExercise>[3]) => Promise<unknown>;

const kindWeeks = (plan: ExercisePlan) => plan.weeks as (ExerciseWeek & KindWeek)[];

/** Los sets de cada tipo de semana, mesociclo por mesociclo. Nada se guarda hasta tocar `Save changes`. */
function Kinds({ plan, own, header, save, onOpen }: { plan: ExercisePlan; own: ProgramExerciseScreenProps; header: React.ReactElement; save: Save; onOpen: (part: Part) => void }) {
  const { signOut } = useAuth();
  const { programId, routineId, position } = own;
  const total = plan.weeks.length;
  const current = programToday(plan.startDate, new Date()).week;
  const from = Math.max(current, 1);
  const [block, setBlock] = useState(plan.weeks[Math.min(from, total) - 1].block);
  const [edits, setEdits] = useState<DraftEdit[]>([]);
  const [tried, setTried] = useState<ExercisePlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const names = [...new Map(plan.weeks.map((w) => [w.block, w.mesocycle])).values()];
  const weeks = plan.weeks.filter((w) => w.block === block);
  const places = kindWeeks(plan).map((w, i, all): WeekPlace => ({ block: w.block, kind: w.kind, nth: all.slice(0, i).filter((o) => o.block === w.block && o.kind === w.kind).length }));
  const kinds = numberEdits(places, edits).map(({ week, onward, kind }) => ({ week, onward, kind: kind! }));
  const key = kinds.length ? JSON.stringify(kinds) : null;

  // El servidor calcula cómo siguen las otras semanas; al guardar hace la misma cuenta.
  useEffect(() => {
    if (!key) return;
    let old = false;
    const timer = setTimeout(() => {
      tryKinds(programId, routineId, position, JSON.parse(key)).then(
        (next) => old || setTried(next),
        (err) => {
          if (old) return;
          if (err instanceof UnauthorizedError) signOut();
          else setMessage({ text: 'Could not calculate the other weeks. Check your connection.', error: true });
        },
      );
    }, 200);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [key, programId, routineId, position, signOut]);

  const submit = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await save({ kinds });
      setEdits([]);
      setTried(null);
      setMessage({ text: 'Saved. Send the week again if it is already in Hevy.', error: false });
    } catch (err) {
      if (err instanceof UnauthorizedError) signOut();
      else setMessage({ text: 'Could not save. Check your connection and try again.', error: true });
    } finally {
      setSaving(false);
    }
  };

  const dirty = edits.length > 0;
  const row = (title: string, line: string, part: Part) => <ListRow title={title} lines={[dirty ? 'Save your changes first.' : line]} end={dirty ? undefined : 'chevronRight'} onPress={dirty ? undefined : () => onOpen(part)} />;
  return (
    <Screen
      includeBottomInset
      header={header}
      footer={
        <>
          {message ? (
            <AppText variant="secondary" color={message.error ? 'error' : 'success'} accessibilityLiveRegion="polite">
              {message.text}
            </AppText>
          ) : null}
          <Button label="Save changes" loading={saving} disabled={!dirty} onPress={submit} />
        </>
      }
    >
      <MesocycleStepper names={names} value={block} detail={`${weekRange(weeks[0].week, weeks.length)}${weeks.some((w) => w.week === current) ? `, now in week ${current}` : ''}`} onChange={setBlock} />
      <Surface style={styles.kinds}>
        <KindEditor
          exercise={{ routineId, position, type: plan.type, oneRepMaxKg: plan.oneRepMax?.kg ?? null }}
          weeks={kindWeeks((dirty && tried) || plan)}
          planned={kindWeeks(plan)}
          block={block}
          from={from}
          current={current}
          edits={edits}
          onEdits={(next) => {
            if (saving) return;
            setMessage(null);
            setEdits(next);
          }}
        />
      </Surface>
      {row('Week by week', 'Change a single week.', 'weeks')}
      {plan.oneRepMax ? row(plan.oneRepMax.estimated ? 'Estimated 1RM' : 'Your 1RM', `${plan.oneRepMax.kg} ${weightUnit()}${plan.oneRepMax.estimated ? ', from your routine' : ''}`, 'max') : null}
    </Screen>
  );
}

/** `part`: solo una parte, en los programas que se editan por tipo de semana. */
function Editor({ plan, part, save }: { plan: ExercisePlan; part: Part | null; save: Save }) {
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
      {oneRepMax && part !== 'weeks' ? (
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
      {!part && hasLoad && plan.weeks.some((w) => w.raise && w.week > from) ? (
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

      {part === 'max' ? null : (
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
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  kinds: { gap: spacing.sm },
  flex: { flex: 1 },
  step: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  weekGroup: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  week: { width: 52 },
  tag: { fontSize: 12, lineHeight: 16 },
  heading: { flex: 1, textAlign: 'center' },
});
