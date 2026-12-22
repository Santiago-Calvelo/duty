import { Platform, Switch, View } from 'react-native';

import type { ProgressionMode, Progression } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { TextField } from '@/components/ui/text-field';
import type { PlannedBlock } from '@/domain/planner';
import { parseNumber } from '@/domain/program';
import { createStyles, spacing, useTheme } from '@/theme';

// Más de 8 semanas no caben en el gráfico de un mesociclo.
const LIMITS = { weeks: [1, 8, true], stepKg: [1.25, 50, false], stepReps: [1, 10, true], stepWeeks: [1, 8, true], pctStart: [30, 100, false], pctEnd: [30, 100, false], setsStartPct: [20, 200, false], setsEndPct: [20, 200, false], rirStart: [0, 10, true], rirEnd: [0, 10, true], deloadLoadPct: [0, 90, false], deloadSetsPct: [0, 90, false] } as const;
type NumericField = keyof typeof LIMITS;
const FIELDS = Object.keys(LIMITS) as NumericField[];

/** Un mesociclo mientras se edita: los números son texto hasta guardar. */
export interface BlockDraft extends Record<NumericField, string>, Pick<Progression, 'mode' | 'mainOnly' | 'deload'> {
  key: number;
  name: string;
  why: string;
}

export function toDraft({ name, weeks, why, progression }: PlannedBlock, key: number): BlockDraft {
  const numbers = Object.fromEntries(FIELDS.map((f) => [f, String({ ...progression, weeks }[f])])) as Record<NumericField, string>;
  return { ...numbers, key, name, why, mode: progression.mode, mainOnly: progression.mainOnly, deload: progression.deload };
}

function valueOf(block: BlockDraft, field: NumericField): number | null {
  const n = parseNumber(block[field]);
  const [min, max, integer] = LIMITS[field];
  return n == null || n < min || n > max || (integer && !Number.isInteger(n)) ? null : n;
}

/** `null` si falta un número o no es válido. */
export function toBlock(b: BlockDraft, fallbackName: string): PlannedBlock | null {
  const n = Object.fromEntries(FIELDS.map((f) => [f, valueOf(b, f)])) as Record<NumericField, number | null>;
  if (Object.values(n).includes(null)) return null;
  const { weeks, ...numbers } = n as Record<NumericField, number>;
  return { name: b.name.trim() || fallbackName, weeks, why: b.why, progression: { ...numbers, mode: b.mode, mainOnly: b.mainOnly, deload: b.deload } };
}

const MODES = [
  { value: 'reps', label: 'Reps' },
  { value: 'weight', label: 'Weight' },
  { value: 'percent', label: '1RM' },
  { value: 'hold', label: 'Same' },
] as const;
const MODE_HELP: Record<ProgressionMode, string> = {
  weight: 'The weight goes up about 2.5% a week, in jumps of the kg you set. Light exercises wait longer for each jump.',
  reps: 'Reps go up every week. When the jump in weight is realistic, the weight goes up and the reps start again.',
  percent: 'The weight is a percentage of your 1RM. Duty estimates it from each routine, and you can enter yours in each exercise. Reps come down if the weight does not allow them.',
  hold: 'Weight and reps stay the same.',
};

// En web el color del botón encendido va aparte; sin él es verde.
const WEB_SWITCH = Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {};

function Toggle({ label, help, value, onChange }: { label: string; help: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.switch}>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="secondary" color="textMuted">
          {help}
        </AppText>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.borderStrong }} thumbColor="#FFFFFF" {...WEB_SWITCH} />
    </View>
  );
}

export interface BlockCardProps {
  block: BlockDraft;
  placeholder: string;
  onChange: (change: Partial<BlockDraft>) => void;
  onRemove?: () => void;
}

/** Todas las reglas de un mesociclo. Vienen propuestas: se abre solo para cambiar algo. */
export function BlockCard({ block, placeholder, onChange, onRemove }: BlockCardProps) {
  const styles = useStyles();
  const field = (name: NumericField, label: string) => (
    <TextField label={label} value={block[name]} onChangeText={(text) => onChange({ [name]: text })} inputMode="decimal" selectTextOnFocus invalid={valueOf(block, name) == null} style={styles.flex} />
  );
  return (
    <View style={styles.card}>
      <View style={styles.pair}>
        <TextField label="Name" value={block.name} onChangeText={(name) => onChange({ name })} maxLength={80} placeholder={placeholder} style={styles.wide} />
        {field('weeks', 'Weeks')}
      </View>
      <View style={styles.field}>
        <AppText variant="secondary" color="textMuted">
          What goes up
        </AppText>
        <SegmentedControl options={MODES} value={block.mode} onChange={(mode) => onChange({ mode })} accessibilityLabel={`${block.name || placeholder}, what goes up`} />
        <AppText variant="secondary" color="textMuted">
          {MODE_HELP[block.mode]}
        </AppText>
      </View>
      {block.mode === 'reps' ? (
        <View style={styles.pair}>
          {field('stepReps', 'Reps added per week')}
          {field('stepWeeks', 'Min. weeks per weight')}
        </View>
      ) : null}
      {block.mode === 'percent' ? (
        <>
          <View style={styles.pair}>
            {field('pctStart', '% of 1RM, first week')}
            {field('pctEnd', '% of 1RM, last week')}
          </View>
          <Toggle label="Main lifts only" help="Exercises of 12 reps or more add reps instead" value={block.mainOnly} onChange={(mainOnly) => onChange({ mainOnly })} />
        </>
      ) : null}
      {block.mode === 'reps' || block.mode === 'weight' ? field('stepKg', 'Kg per jump') : null}
      <View style={styles.pair}>
        {field('setsStartPct', 'Sets, first week (%)')}
        {field('setsEndPct', 'Sets, last week (%)')}
      </View>
      <AppText variant="secondary" color="textMuted">
        100% is the number of sets in your routine.
      </AppText>
      <View style={styles.pair}>
        {field('rirStart', 'RIR, first week')}
        {field('rirEnd', 'RIR, last week')}
      </View>
      <Toggle label="Deload in the last week" help="Less weight and fewer sets" value={block.deload} onChange={(deload) => onChange({ deload })} />
      {block.deload ? (
        <View style={styles.pair}>
          {field('deloadLoadPct', 'Less weight (%)')}
          {field('deloadSetsPct', 'Fewer sets (%)')}
        </View>
      ) : null}
      {onRemove ? <Button label="Remove mesocycle" variant="secondary" onPress={onRemove} /> : null}
    </View>
  );
}

const useStyles = createStyles(() => ({
  card: { gap: spacing.sm, paddingBottom: spacing.md },
  field: { gap: spacing.xxs },
  flex: { flex: 1 },
  wide: { flex: 2 },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  switch: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
