import { StyleSheet, View } from 'react-native';

import type { CycleProgression, NewMesocycle, ProgramPreview } from '@/api/programs';
import { WeekBars } from '@/components/charts/week-bars';
import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Stepper } from '@/components/ui/stepper';
import { Surface } from '@/components/ui/surface';
import { weekday } from '@/domain/format';
import { describeProgression, KIND_LABEL, MAX_MESOCYCLES, toMesocycles, type ProgramDraft } from '@/domain/planner';
import { formatSetReps, weekRange, weeksText } from '@/domain/program';
import { weightUnit } from '@/domain/units';
import { spacing } from '@/theme';

import { onceText, type WeekPlan } from './days-panel';
import { tagsText, type Tags } from './tags-panel';
import { WeekCounts } from './week-counts';
import { WeekTypes } from './week-types';

export type Level = 'micro' | 'meso' | 'macro';
const LEVELS = [
  { value: 'micro', label: 'Microcycle' },
  { value: 'meso', label: 'Mesocycle' },
  { value: 'macro', label: 'Macrocycle' },
] as const;

export interface LevelsStepProps {
  level: Level;
  onLevel: (level: Level) => void;
  draft: ProgramDraft;
  onGeneral: (general: CycleProgression) => void;
  onMesocycles: (count: number) => void;
  week: WeekPlan;
  onOpenDays: () => void;
  tags: Tags;
  onOpenTags: () => void;
  onOpenBlock: (block: number) => void;
  /** `null` mientras se calcula. */
  preview: ProgramPreview | null;
}

/** `Mesocycle 3 has its own settings`, para no cambiar algo general y esperar que se note ahí. */
function ownText({ own }: ProgramDraft): string | null {
  const numbers = own.flatMap((o, i) => (o ? [i + 1] : []));
  if (!numbers.length) return null;
  return numbers.length === 1 ? `Mesocycle ${numbers[0]} has its own settings. Change them in Macrocycle.` : `Mesocycles ${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]} have their own settings. Change them in Macrocycle.`;
}

/** Paso 2: los tres niveles juntos. Vienen completos desde el objetivo. */
export function LevelsStep({ level, onLevel, draft, onGeneral, onMesocycles, week, onOpenDays, tags, onOpenTags, onOpenBlock, preview }: LevelsStepProps) {
  const own = ownText(draft);
  return (
    <>
      <SegmentedControl options={LEVELS} value={level} onChange={onLevel} accessibilityLabel="Part of the program" />
      {level === 'micro' ? (
        <>
          <SectionHeader title="How each type of week works" subtitle="Already filled in. Tap a number to change it." />
          <WeekTypes value={draft.general} onChange={onGeneral} />
          {preview ? <ListRow title="Main and accessory exercises" lines={[tagsText(preview, tags, draft.accessories ?? 'same')]} end="chevronRight" onPress={onOpenTags} /> : null}
          <ListRow title="Training days" lines={[...week.picked.map((r) => `${r.title}: ${(week.days[r.id] ?? []).map(weekday).join(', ') || 'no day'}`), onceText(week)]} icon="calendar" end="chevronRight" onPress={onOpenDays} />
        </>
      ) : null}
      {level === 'meso' ? (
        <>
          <WeekCounts title={(weeks) => `${weeks} in each mesocycle`} value={draft.general} onChange={onGeneral} />
          <Example draft={draft} preview={preview} />
        </>
      ) : null}
      {level === 'macro' ? <Macro draft={draft} onMesocycles={onMesocycles} onOpenBlock={onOpenBlock} preview={preview} /> : null}
      {own && level !== 'macro' ? (
        <AppText variant="secondary" color="textMuted">
          {own}
        </AppText>
      ) : null}
    </>
  );
}

/** Un ejercicio real del usuario en el primer mesociclo que sigue las reglas generales. */
function Example({ draft, preview }: { draft: ProgramDraft; preview: ProgramPreview | null }) {
  const exercise = preview?.exercises.find((e) => e.weeks[0].kg != null) ?? preview?.exercises[0];
  const block = Math.max(0, draft.own.indexOf(null));
  if (!preview || !exercise) return null;
  const weeks = preview.weeks.filter((w) => w.mesocycle === block);
  return (
    <Surface>
      <SectionHeader title={`${exercise.title}, week by week`} subtitle={draft.own.length > 1 ? `Mesocycle ${block + 1}` : undefined} />
      <View style={styles.example}>
        {weeks.map((w) => {
          const { kg, setReps, sets } = exercise.weeks[w.week - 1];
          const reps = formatSetReps(setReps);
          return (
            <View key={w.week} accessible style={styles.line}>
              <AppText variant="label" color={w.kind === 'load' ? 'textPrimary' : 'textMuted'} style={styles.flex}>
                {`${w.week}. ${KIND_LABEL[w.kind]}`}
              </AppText>
              <AppText variant="data" color={w.kind === 'load' ? 'success' : 'textMuted'}>
                {[reps.includes('×') ? reps : `${sets} × ${reps || '1'}`, kg == null ? null : `${kg} ${weightUnit()}`].filter(Boolean).join(', ')}
              </AppText>
            </View>
          );
        })}
      </View>
    </Surface>
  );
}

/** Con qué peso empieza cada mesociclo. Si se mezclan modos, los que van por % no siguen a los otros. */
function startsText(blocks: NewMesocycle[]): string {
  if (!blocks.some((b) => b.progression.cycle.load.weeks)) return 'Without load weeks, every mesocycle repeats the same weight.';
  const byPercent = blocks.filter((b) => b.progression.mode === 'percent').length;
  return `Each mesocycle starts a little heavier than the previous one started, with your first reps again.${byPercent && byPercent < blocks.length ? ' Those by % of 1RM take their weight from the percentage.' : ''}`;
}

function Macro({ draft, onMesocycles, onOpenBlock, preview }: Pick<LevelsStepProps, 'draft' | 'onMesocycles' | 'onOpenBlock' | 'preview'>) {
  const blocks = toMesocycles(draft);
  const count = blocks.length;
  const sets = preview?.weeks.map((w) => w.plannedSets) ?? [];
  const range = `${Math.min(...sets)} to ${Math.max(...sets)} sets.${preview?.weeks.some((w) => w.deload) ? ' Outlined weeks are deloads.' : ''}`;
  return (
    <>
      <Surface>
        <Stepper
          label="Mesocycles"
          hint={`${weeksText(blocks.reduce((n, b) => n + b.weeks, 0))} in total`}
          value={String(count)}
          onDecrease={count > 1 ? () => onMesocycles(count - 1) : undefined}
          onIncrease={count < MAX_MESOCYCLES ? () => onMesocycles(count + 1) : undefined}
        />
      </Surface>
      {preview ? (
        <Surface style={styles.card}>
          <SectionHeader title="Planned sets per week" subtitle={range} />
          <WeekBars weeks={preview.weeks.map((w) => ({ ...w, index: w.week }))} />
        </Surface>
      ) : null}
      <View style={styles.list}>
        {blocks.map((b, i) => (
          <ListRow
            key={i}
            icon="layers"
            title={b.name}
            lines={[weekRange(blocks.slice(0, i).reduce((n, x) => n + x.weeks, 1), b.weeks), draft.own[i] ? `Own settings: ${describeProgression(b.progression, b.weeks)}` : null]}
            end="chevronRight"
            accessibilityHint="Opens its settings"
            onPress={() => onOpenBlock(i)}
          />
        ))}
      </View>
      {count > 1 ? (
        <AppText variant="secondary" color="textMuted">
          {startsText(blocks)}
        </AppText>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  list: { gap: spacing.xs },
  flex: { flex: 1 },
  example: { paddingTop: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
});
