import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Switch, View } from 'react-native';

import { ApiError, UnauthorizedError } from '@/api/client';
import { createProgram, type NewMesocycle, type ProgressionMode } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';
import { Icon } from '@/components/icons/icon';
import { AppHeader } from '@/components/ui/app-header';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Stepper } from '@/components/ui/stepper';
import { Surface } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { formatShortDate, weekday } from '@/domain/format';
import { mondayOf, parseNumber } from '@/domain/program';
import { useHevyData } from '@/screens/hevy/use-hevy-data';
import { borderWidth, createStyles, radius, spacing, useTheme } from '@/theme';

/** Un mesociclo mientras se escribe: los números son texto hasta guardar. */
interface BlockDraft {
  key: number;
  name: string;
  weeks: string;
  mode: ProgressionMode;
  stepKg: string;
  stepReps: string;
  stepWeeks: string;
  pctStart: string;
  pctEnd: string;
  rirStart: string;
  rirEnd: string;
  deload: boolean;
  deloadLoadPct: string;
  deloadSetsPct: string;
}

// Punto de partida editable, no una recomendación (RN-18).
const newBlock = (key: number): BlockDraft => ({ key, name: '', weeks: '6', mode: 'reps', stepKg: '2.5', stepReps: '1', stepWeeks: '2', pctStart: '70', pctEnd: '80', rirStart: '3', rirEnd: '1', deload: true, deloadLoadPct: '10', deloadSetsPct: '50' });

const MODES = [
  { value: 'weight', label: 'Weight' },
  { value: 'reps', label: 'Reps' },
  { value: 'percent', label: '% of 1RM' },
] as const;
const MODE_HELP: Record<ProgressionMode, string> = {
  weight: 'The weight goes up about 2.5% a week, in jumps of the kg you set. Light exercises wait longer for each jump.',
  reps: 'Reps go up every week. When the jump in weight is realistic, the weight goes up and the reps start again.',
  percent: 'The weight is a percentage of your 1RM. Duty estimates it from each routine, and you can enter yours in each exercise. Reps come down if the weight does not allow them. Exercises without a 1RM keep their weight.',
};

type Goal = 'muscle' | 'strength' | 'simple';
type Preset = Pick<BlockDraft, 'mode' | 'pctStart' | 'pctEnd'>;
// Cada objetivo elige el modo; los números son los mismos puntos de partida, y se cambian en Customize.
const GOALS: { value: Goal; label: string; help: string; preset: Preset }[] = [
  { value: 'muscle', label: 'Build muscle', help: 'Reps go up first, then the weight', preset: { mode: 'reps', pctStart: '70', pctEnd: '80' } },
  { value: 'strength', label: 'Get stronger', help: 'Heavier weeks, as a % of your 1RM', preset: { mode: 'percent', pctStart: '75', pctEnd: '85' } },
  { value: 'simple', label: 'Keep it simple', help: 'Same reps, small weight jumps', preset: { mode: 'weight', pctStart: '70', pctEnd: '80' } },
];

// Más de 8 semanas no caben en el gráfico de un mesociclo.
const LIMITS = { weeks: [1, 8, true], stepKg: [1.25, 50, false], stepReps: [1, 10, true], stepWeeks: [1, 8, true], pctStart: [30, 100, false], pctEnd: [30, 100, false], rirStart: [0, 10, true], rirEnd: [0, 10, true], deloadLoadPct: [0, 90, false], deloadSetsPct: [0, 90, false] } as const;
type NumericField = keyof typeof LIMITS;

function valueOf(block: BlockDraft, field: NumericField): number | null {
  const n = parseNumber(block[field]);
  const [min, max, integer] = LIMITS[field];
  const low = field === 'weeks' && block.deload ? 2 : min;
  return n == null || n < low || n > max || (integer && !Number.isInteger(n)) ? null : n;
}

function toMesocycle(b: BlockDraft, fallbackName: string): NewMesocycle | null {
  const n = Object.fromEntries((Object.keys(LIMITS) as NumericField[]).map((f) => [f, valueOf(b, f)])) as Record<NumericField, number | null>;
  if (Object.values(n).includes(null)) return null;
  const { weeks, ...rules } = n as Record<NumericField, number>;
  return { name: b.name.trim() || fallbackName, weeks, progression: { ...rules, mode: b.mode, deload: b.deload } };
}

// En web el color del botón encendido va aparte; sin él es verde.
const WEB_SWITCH = Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {};

/** Crear un programa: días, objetivo y semanas. Nombre, inicio y reglas de cada mesociclo tienen un valor propuesto y se cambian en Customize. */
export function NewProgramScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const styles = useStyles();
  const { colors } = useTheme();
  const [goal, setGoal] = useState<Goal | null>('muscle');
  const [custom, setCustom] = useState(false);
  const [name, setName] = useState('');
  const [objective, setObjective] = useState('');
  const [start, setStart] = useState<'this' | 'next'>('this');
  const [blocks, setBlocks] = useState<BlockDraft[]>([newBlock(0)]);
  const [days, setDays] = useState<Record<string, number[]>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date();
  const startDate = mondayOf(today, start === 'this' ? 0 : 1);
  const goalLabel = GOALS.find((g) => g.value === goal)?.label;
  const programName = name.trim() || goalLabel || 'My program';
  const blockName = (i: number) => `Mesocycle ${i + 1}`;
  const mesocycles = blocks.map((b, i) => toMesocycle(b, blockName(i)));
  const routines = Object.entries(days)
    .filter(([, d]) => d.length > 0)
    .map(([routineId, d]) => ({ routineId, days: d }));
  const weeks = mesocycles.reduce((n, m) => n + (m?.weeks ?? 0), 0);
  const missing = mesocycles.includes(null) ? 'Complete the numbers of every mesocycle (up to 8 weeks each).' : !routines.length ? 'Choose the days of at least one routine.' : null;

  const pickGoal = (g: (typeof GOALS)[number]) => {
    setGoal(g.value);
    setBlocks((list) => list.map((b) => ({ ...b, ...g.preset })));
  };
  // Con el modo cambiado a mano, ya no es uno de los objetivos propuestos.
  const update = (key: number, change: Partial<BlockDraft>) => {
    if (change.mode) setGoal(null);
    setBlocks((list) => list.map((b) => (b.key === key ? { ...b, ...change } : b)));
  };
  const single = blocks.length === 1 ? blocks[0] : null;
  const length = single && (valueOf(single, 'weeks') ?? 6);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { id } = await createProgram({ name: programName, objective, startDate, mesocycles: mesocycles as NewMesocycle[], routines });
      router.replace({ pathname: '/programs/[programId]', params: { programId: id } });
    } catch (err) {
      if (err instanceof UnauthorizedError) return signOut();
      setError(
        err instanceof ApiError && err.status === 409
          ? 'One of the routines has no exercises, or changed in Hevy. Wait for the sync to finish and try again.'
          : 'Could not create the program. Check your connection and try again.',
      );
      setSaving(false);
    }
  };

  return (
    <Screen includeBottomInset header={<AppHeader variant="detail" title="New program" onBack={() => (router.canGoBack() ? router.back() : router.replace('/programs'))} />}>
      <RoutinePicker days={days} onChange={setDays} />

      <Surface style={styles.card}>
        <SectionHeader title="What is your goal?" />
        <View accessibilityRole="radiogroup" accessibilityLabel="Goal" style={styles.goals}>
          {GOALS.map((g) => {
            const checked = g.value === goal;
            return (
              <Pressable key={g.value} accessibilityRole="radio" accessibilityLabel={`${g.label}. ${g.help}`} accessibilityState={{ checked }} aria-checked={checked} onPress={() => pickGoal(g)} style={({ pressed }) => [styles.goal, checked && styles.goalOn, pressed && { opacity: 0.8 }]}>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{g.label}</AppText>
                  <AppText variant="secondary" color="textMuted">
                    {g.help}
                  </AppText>
                </View>
                {checked ? <Icon name="check" size={20} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Surface>

      {single && length ? (
        <Surface>
          <Stepper
            label="Weeks"
            hint={single.deload ? 'The last one is a deload' : undefined}
            value={String(length)}
            onDecrease={length > (single.deload ? 2 : 1) ? () => update(single.key, { weeks: String(length - 1) }) : undefined}
            onIncrease={length < 8 ? () => update(single.key, { weeks: String(length + 1) }) : undefined}
          />
        </Surface>
      ) : null}

      <Button label={custom ? 'Hide options' : 'Customize'} variant="secondary" onPress={() => setCustom(!custom)} />
      {custom ? (
        <>
          <Surface style={styles.card}>
            <TextField label="Name" value={name} onChangeText={setName} maxLength={80} placeholder={programName} />
            <TextField label="Objective (optional)" value={objective} onChangeText={setObjective} maxLength={500} />
            <View style={styles.field}>
              <AppText variant="secondary" color="textMuted">
                Start
              </AppText>
              <SegmentedControl
                options={[
                  { value: 'this', label: 'This week' },
                  { value: 'next', label: 'Next week' },
                ]}
                value={start}
                onChange={setStart}
                accessibilityLabel="Start"
              />
            </View>
          </Surface>

          {blocks.map((b, i) => (
            <BlockCard key={b.key} index={i} block={b} placeholder={blockName(i)} onChange={(change) => update(b.key, change)} onRemove={blocks.length > 1 ? () => setBlocks((list) => list.filter((x) => x.key !== b.key)) : undefined} />
          ))}
          {blocks.length < 8 ? <Button label="Add mesocycle" variant="secondary" onPress={() => setBlocks((list) => [...list, { ...list[list.length - 1], key: Math.max(...list.map((b) => b.key)) + 1, name: '' }])} /> : null}
        </>
      ) : null}

      <AppText variant="secondary" color={error ? 'error' : 'textMuted'} accessibilityLiveRegion="polite" style={styles.center}>
        {error ?? missing ?? `${weeks} ${weeks === 1 ? 'week' : 'weeks'} from Monday, ${formatShortDate(`${startDate}T00:00`)}. Nothing changes in Hevy until you send a week.`}
      </AppText>
      <Button label="Create program" loading={saving} disabled={missing != null} onPress={save} />
    </Screen>
  );
}

interface BlockCardProps {
  index: number;
  block: BlockDraft;
  placeholder: string;
  onChange: (change: Partial<BlockDraft>) => void;
  onRemove?: () => void;
}

function BlockCard({ index, block, placeholder, onChange, onRemove }: BlockCardProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const field = (name: NumericField, label: string) => (
    <TextField label={label} value={block[name]} onChangeText={(text) => onChange({ [name]: text })} inputMode="decimal" selectTextOnFocus invalid={valueOf(block, name) == null} style={styles.flex} />
  );
  return (
    <Surface style={styles.card}>
      <SectionHeader title={`Mesocycle ${index + 1}`} trailing={onRemove ? <Button label="Remove" variant="secondary" onPress={onRemove} /> : undefined} />
      <TextField label="Name" value={block.name} onChangeText={(name) => onChange({ name })} maxLength={80} placeholder={placeholder} />
      <View style={styles.pair}>
        {field('weeks', 'Weeks')}
        {block.mode === 'weight' ? field('stepKg', 'Kg per jump') : block.mode === 'reps' ? field('stepReps', 'Reps added per week') : <View style={styles.flex} />}
      </View>
      <View style={styles.field}>
        <AppText variant="secondary" color="textMuted">
          Progress by
        </AppText>
        <SegmentedControl options={MODES} value={block.mode} onChange={(mode) => onChange({ mode })} accessibilityLabel={`Mesocycle ${index + 1}, progress by`} />
        <AppText variant="secondary" color="textMuted">
          {MODE_HELP[block.mode]}
        </AppText>
      </View>
      {block.mode === 'reps' ? (
        <View style={styles.pair}>
          {field('stepWeeks', 'Min. weeks per weight')}
          {field('stepKg', 'Kg per jump')}
        </View>
      ) : null}
      {block.mode === 'percent' ? (
        <View style={styles.pair}>
          {field('pctStart', '% of 1RM, first week')}
          {field('pctEnd', '% of 1RM, last week')}
        </View>
      ) : null}
      <View style={styles.pair}>
        {field('rirStart', 'RIR, first week')}
        {field('rirEnd', 'RIR, last week')}
      </View>
      <View style={styles.switch}>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">Deload in the last week</AppText>
          <AppText variant="secondary" color="textMuted">
            Less weight and fewer sets
          </AppText>
        </View>
        <Switch accessibilityLabel="Deload in the last week" value={block.deload} onValueChange={(deload) => onChange({ deload })} trackColor={{ true: colors.primary, false: colors.borderStrong }} thumbColor="#FFFFFF" {...WEB_SWITCH} />
      </View>
      {block.deload ? (
        <View style={styles.pair}>
          {field('deloadLoadPct', 'Less weight, %')}
          {field('deloadSetsPct', 'Fewer sets, %')}
        </View>
      ) : null}
    </Surface>
  );
}

function RoutinePicker({ days, onChange }: { days: Record<string, number[]>; onChange: (days: Record<string, number[]>) => void }) {
  const styles = useStyles();
  const { sync, routines, hasMore, loadingMore, loadMore, failed } = useHevyData();
  const toggle = (id: string, day: number) => {
    const current = days[id] ?? [];
    onChange({ ...days, [id]: current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort() });
  };
  const empty = failed ? 'Could not load your routines. Check your connection and open this screen again.' : !sync || sync.status === 'running' ? 'Syncing your routines…' : 'You have no routines in Hevy yet. Create one there and come back.';
  return (
    <Surface style={styles.card}>
      <SectionHeader title="Which days do you train?" subtitle="Choose the days of each Hevy routine" />
      {routines.map((r) => (
        <View key={r.id} style={styles.routine}>
          <AppText variant="bodyStrong">{r.title}</AppText>
          <View style={styles.days}>
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const checked = days[r.id]?.includes(day) ?? false;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${r.title}, ${weekday(day)}`}
                  accessibilityState={{ checked }}
                  aria-checked={checked}
                  onPress={() => toggle(r.id, day)}
                  style={({ pressed }) => [styles.day, checked && styles.dayOn, pressed && { opacity: 0.8 }]}
                >
                  <AppText variant="secondaryStrong" color={checked ? 'textOnPrimary' : 'textPrimary'}>
                    {weekday(day)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {routines.length === 0 ? <AppText color="textMuted">{empty}</AppText> : null}
      {hasMore ? <Button label="Load more" variant="secondary" loading={loadingMore} onPress={loadMore} /> : null}
    </Surface>
  );
}

const useStyles = createStyles((t) => ({
  card: { gap: spacing.sm },
  goals: { gap: spacing.xs },
  goal: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: borderWidth.hairline, borderColor: t.colors.border, backgroundColor: t.colors.controlFill },
  goalOn: { borderColor: t.colors.primary },
  field: { gap: spacing.xxs },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  switch: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  routine: { gap: spacing.xs },
  days: { flexDirection: 'row', gap: spacing.xxs },
  day: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: borderWidth.hairline, borderColor: t.colors.border, backgroundColor: t.colors.controlFill },
  dayOn: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
}));
