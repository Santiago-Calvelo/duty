import { useState } from 'react';
import { Platform, Pressable, Switch, View } from 'react-native';

import type { ClimbUnit, KindSets, WeekKind } from '@/api/programs';
import { SET_TYPE } from '@/components/routine/routine-exercise';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { TextField } from '@/components/ui/text-field';
import { setLabels } from '@/domain/format';
import { KIND_LABEL, KINDS, type DraftEdit, type WeekPlace } from '@/domain/planner';
import { weekRange } from '@/domain/program';
import { minStep, weightUnit } from '@/domain/units';
import { addSet, climbStep, fieldText, hasField, isWork, kindOnward, kindWarning, lowReps, MAX_SETS, pendingKind, putKind, removeSet, sameTargets, setFields, setKindOnward, topKg, withField, type KindWeek, type SetField } from '@/domain/week-kinds';
import { borderWidth, createStyles, minTouchTarget, radius, spacing, useTheme } from '@/theme';

// En web el color del botón encendido va aparte; sin él es verde.
const WEB_SWITCH = Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {};

const SPOKEN: Record<SetField, string> = { kg: 'weight', reps: 'reps', time: 'time', meters: 'meters', rir: 'reps in reserve' };
const fieldLabel = (field: SetField) => ({ kg: weightUnit() === 'lbs' ? 'Lbs' : 'Kg', reps: 'Reps', time: 'Time', meters: 'Meters', rir: 'RIR' })[field];

/** Cuánto cambia cada toque, el tope y cómo se lee lo que sube por semana. */
const CLIMB: Record<ClimbUnit, { by: () => number; max: number; text: (n: number) => string }> = {
  kg: { by: () => (weightUnit() === 'lbs' ? minStep() : 0.5), max: 50, text: (n) => `${n} ${weightUnit()}` },
  reps: { by: () => 1, max: 10, text: (n) => `${n} ${n === 1 ? 'rep' : 'reps'}` },
  pct: { by: () => 0.5, max: 10, text: (n) => `${n}%` },
};

export interface KindEditorProps {
  exercise: Pick<DraftEdit, 'routineId' | 'position'> & { type: string | null; oneRepMaxKg: number | null };
  /** Todas las semanas del programa, como quedan con los cambios. */
  weeks: KindWeek[];
  /** Las mismas, sin los cambios. */
  planned: KindWeek[];
  block: number;
  /** Primera semana que se puede cambiar (RN-09). */
  from: number;
  /** Semana en curso, si el programa ya empezó. */
  current?: number;
  edits: DraftEdit[];
  onEdits: (edits: DraftEdit[]) => void;
}

/** Los sets de un ejercicio en un mesociclo, con una pestaña por tipo de semana. */
export function KindEditor({ exercise, weeks: all, planned, block, from, current, edits, onEdits }: KindEditorProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [tab, setTab] = useState<WeekKind>(() => all.find((w) => w.week === current)?.kind ?? 'normal');
  // Lo que se está escribiendo; al salir de la celda vuelve lo último que valía.
  const [draft, setDraft] = useState<{ cell: string; text: string } | null>(null);
  // Antes del primer cambio no hay dónde guardarlo.
  const [spread, setSpread] = useState<Record<number, boolean>>({});

  const weeks = all.filter((w) => w.block === block);
  const ofKind = (kind: WeekKind) => weeks.filter((w) => w.kind === kind);
  const kinds = KINDS.filter((k) => ofKind(k).length);
  const kind = kinds.includes(tab) ? tab : kinds[0];
  const own = ofKind(kind);
  const open = own.filter((w) => w.week >= from);
  const past = !open.length;
  const first = open[0] ?? own[0];
  const plannedSets = planned.find((w) => w.week === first.week)?.targets ?? first.targets;
  const isEdited = (k: WeekKind) => ofKind(k).some((w) => !sameTargets(w.targets, planned.find((p) => p.week === w.week)?.targets ?? w.targets));

  const placeOf = (w: KindWeek): WeekPlace => ({ block: w.block, kind: w.kind, nth: weeks.filter((o) => o.kind === w.kind).indexOf(w) });
  const pending = pendingKind(edits, exercise, placeOf(first));
  const sets = pending?.sets ?? first.targets;
  const onward = kindOnward(edits, exercise, block) ?? spread[block] ?? false;
  const save = (week: KindWeek, change: KindSets) => onEdits(putKind(edits, { routineId: exercise.routineId, position: exercise.position, place: placeOf(week), onward, kind: change }));

  const fields = setFields(exercise.type);
  const labels = setLabels(sets.map((s) => s.setType));
  const count = sets.filter(isWork).length;
  const assisted = exercise.type === 'bodyweight_assisted_reps';

  const loads = weeks.filter((w) => w.kind === 'load' && w.week >= from);
  const unit = loads[0]?.climb ?? null;
  const loadStep = unit && (pendingKind(edits, exercise, placeOf(loads[0]))?.step?.[unit] ?? climbStep(loads, unit, exercise.oneRepMaxKg, assisted));
  // Con lo que se está escribiendo: el arreglo se arma sobre esos sets y no los pisa.
  const written = weeks.map((w) => ({ ...w, targets: pendingKind(edits, exercise, placeOf(w))?.sets ?? w.targets }));
  const warning = past ? null : kindWarning(written, planned, from, unit === 'kg' ? Math.max(0, loadStep ?? 0) : 0, assisted);

  const steady = open.every((w) => sameTargets(w.targets, first.targets));
  const range = open.length ? weekRange(open[0].week, open.length).toLowerCase() : '';
  const hint = past
    ? `${weekRange(own[0].week, own.length)} ${own.length > 1 ? 'are past, so they stay' : 'is past, so it stays'} as planned.`
    : open.length === 1
      ? `The sets of week ${first.week}.`
      : steady
        ? `The same sets in ${range}.`
        : `These are the sets of week ${first.week}. The next ${KIND_LABEL[kind].toLowerCase()} weeks go on from here.`;

  return (
    <>
      <View accessibilityRole="tablist" accessibilityLabel="Week type" style={styles.tabs}>
        {kinds.map((k) => {
          const selected = k === kind;
          const list = ofKind(k);
          const edited = isEdited(k);
          const span = list.length > 1 ? `W ${list[0].week}–${list[list.length - 1].week}` : `W ${list[0].week}`;
          return (
            <Pressable key={k} accessibilityRole="tab" accessibilityLabel={`${KIND_LABEL[k]}, ${weekRange(list[0].week, list.length).toLowerCase()}${edited ? ', edited' : ''}`} accessibilityState={{ selected }} aria-selected={selected} onPress={() => setTab(k)} style={({ pressed }) => [styles.tab, selected && styles.tabSelected, pressed && styles.pressed]}>
              <AppText variant={selected ? 'bodyStrong' : 'body'} color={selected ? 'primary' : 'textMuted'} maxFontSizeMultiplier={1.2}>
                {KIND_LABEL[k]}
              </AppText>
              <AppText variant="secondary" color={edited ? 'warning' : 'textMuted'} maxFontSizeMultiplier={1.1}>
                {edited ? 'Edited' : span}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="secondary" color="textMuted">
        {hint}
      </AppText>

      <View style={styles.sets}>
        <View style={styles.row} aria-hidden>
          <AppText variant="secondary" color="textMuted" style={styles.number}>
            Set
          </AppText>
          {fields.map((f) => (
            <AppText key={f} variant="secondary" color="textMuted" style={[styles.flex, styles.center]}>
              {fieldLabel(f)}
            </AppText>
          ))}
        </View>
        {sets.map((s, i) => {
          const type = SET_TYPE[s.setType];
          return (
            <View key={i} style={styles.row}>
              <View style={[styles.number, styles.badge]}>
                <AppText variant="label" color={type?.color} accessibilityLabel={type?.name ?? `Set ${labels[i]}`}>
                  {labels[i]}
                </AppText>
              </View>
              {fields.map((f) => {
                if (!hasField(s, f))
                  return (
                    <AppText key={f} color="textMuted" aria-hidden style={[styles.flex, styles.center]}>
                      –
                    </AppText>
                  );
                const cell = `${first.week}/${i}/${f}`;
                const saved = fieldText(s, f);
                const text = draft?.cell === cell ? draft.text : saved;
                return (
                  <TextField
                    key={f}
                    label={`${KIND_LABEL[kind]}, ${type?.name.toLowerCase() ?? `set ${labels[i]}`}, ${f === 'kg' ? `weight in ${weightUnit()}` : SPOKEN[f]}`}
                    hideLabel
                    compact
                    edited={!plannedSets[i] || fieldText(plannedSets[i], f) !== saved}
                    // Hace falta al menos un set de trabajo para guardar el cambio.
                    editable={!past && count > 0}
                    inputMode={f === 'reps' || f === 'time' ? 'text' : 'decimal'}
                    selectTextOnFocus
                    placeholder="–"
                    value={text}
                    invalid={text !== saved && !withField(s, f, text)}
                    onChangeText={(value) => {
                      setDraft({ cell, text: value });
                      const next = withField(s, f, value);
                      if (next) save(first, { sets: sets.map((o, at) => (at === i ? next : o)) });
                    }}
                    onBlur={() => setDraft((d) => (d?.cell === cell ? null : d))}
                    style={styles.flex}
                  />
                );
              })}
            </View>
          );
        })}
      </View>
      {past ? null : (
        <View style={styles.line}>
          <Button label="Add set" variant="secondary" disabled={!count || count >= MAX_SETS} onPress={() => save(first, { sets: addSet(sets) })} style={styles.flex} />
          <Button label="Remove" accessibilityHint="Removes the last set" variant="secondary" disabled={count < 2} onPress={() => save(first, { sets: removeSet(sets) })} style={styles.flex} />
        </View>
      )}
      {warning ? (
        <View accessibilityLiveRegion="polite" style={styles.warning}>
          <AppText variant="bodyStrong" color="warning">
            {warning.title}
          </AppText>
          <AppText variant="secondary" color="textMuted">
            {warning.detail}
          </AppText>
          <Button
            label={warning.fix.label}
            variant="secondary"
            onPress={() => {
              // La celda puede seguir con el foco: que muestre el arreglo y no lo escrito.
              setDraft(null);
              save(warning.fix.week, { sets: warning.fix.sets });
            }}
          />
        </View>
      ) : null}
      {kind === 'load' && unit && open.length > 1 ? (
        <View style={styles.section}>
          <ClimbStepper unit={unit} assisted={assisted} value={loadStep} onChange={(n) => save(first, { sets, step: { [unit]: n } })} />
          <Climb weeks={own} unit={unit} from={from} current={current} />
        </View>
      ) : null}
      {!past && all.some((w) => w.block > block && w.kind === kind) ? (
        <View style={[styles.line, styles.section, styles.toggle]}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Also in the next mesocycles</AppText>
            <AppText variant="secondary" color="textMuted">
              Their weeks move by the same difference.
            </AppText>
          </View>
          <Switch
            accessibilityLabel="Also in the next mesocycles"
            value={onward}
            onValueChange={(on) => {
              setSpread({ ...spread, [block]: on });
              onEdits(setKindOnward(edits, exercise, block, on));
            }}
            trackColor={{ true: colors.primary, false: colors.borderStrong }}
            thumbColor="#FFFFFF"
            {...WEB_SWITCH}
          />
        </View>
      ) : null}
    </>
  );
}

function ClimbStepper({ unit, assisted, value, onChange }: { unit: ClimbUnit; assisted: boolean; value: number | null; onChange: (value: number) => void }) {
  const { by, max, text } = CLIMB[unit];
  const now = value ?? 0;
  const to = (n: number) => () => onChange(Math.min(max, Math.max(0, Math.round(n * 100) / 100)));
  const sign = now < 0 !== (assisted && unit === 'kg') ? '−' : '+';
  return (
    <Stepper
      stacked
      label="Each load week after"
      hint={value == null ? 'Duty waits until each jump is realistic. Change it to add the same every week.' : unit === 'pct' ? 'Of your 1RM. Reps go down when the weight asks for it.' : assisted && unit === 'kg' ? 'Less help in every work set' : 'Added to every work set'}
      value={value == null ? 'Varies' : now === 0 ? 'Same' : `${sign}${text(Math.abs(now))}`}
      type={{ value: Math.max(0, now), min: 0, max, decimal: unit !== 'reps', onType: (n) => to(n)() }}
      onDecrease={value == null || now > 0 ? to(now - by()) : undefined}
      onIncrease={now < max ? to(now + by()) : undefined}
    />
  );
}

/** El peso o las reps de cada semana de carga, para ver cómo sube. */
function Climb({ weeks, unit, from, current }: { weeks: KindWeek[]; unit: ClimbUnit; from: number; current?: number }) {
  const styles = useStyles();
  const values = weeks.map((w) => ({ week: w.week, kg: topKg(w.targets), reps: lowReps(w.targets) }));
  const measure = (v: (typeof values)[number]) => (unit === 'reps' ? v.reps : v.kg) ?? 0;
  const all = values.map(measure);
  const [low, high] = [Math.min(...all), Math.max(...all)];
  return (
    <View style={styles.climb}>
      {values.map((v) => {
        const past = v.week < from;
        const color = past ? 'textMuted' : 'textPrimary';
        const state = v.week === current ? ', now' : past ? ', past' : '';
        const lines = [v.kg == null ? null : `${v.kg} ${weightUnit()}`, v.reps == null ? null : `${v.reps} ${v.reps === 1 ? 'rep' : 'reps'}`].filter((l) => l != null);
        return (
          <View key={v.week} accessible accessibilityLabel={`Week ${v.week}${state}: ${lines.join(', ')}`} style={styles.climbWeek}>
            <View style={[styles.bar, past && styles.barPast, { height: 12 + (high > low ? ((measure(v) - low) / (high - low)) * 28 : 0) }]} />
            <AppText variant="secondary" color={v.week === current ? 'highlight' : 'textMuted'} maxFontSizeMultiplier={1.1}>
              {`W ${v.week}`}
            </AppText>
            {lines.map((l) => (
              <AppText key={l} variant="secondary" color={color} maxFontSizeMultiplier={1.1}>
                {l}
              </AppText>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tabs: { flexDirection: 'row', borderBottomWidth: borderWidth.hairline, borderColor: t.colors.border },
  tab: { flex: 1, minHeight: minTouchTarget + spacing.xs, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderColor: 'transparent' },
  tabSelected: { borderColor: t.colors.primary },
  pressed: { opacity: 0.8 },
  sets: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  number: { width: 36, textAlign: 'center' },
  badge: { minHeight: 32, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: t.colors.surfaceInteractive },
  warning: { gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, borderWidth: borderWidth.hairline, borderColor: t.colors.warning },
  section: { gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
  toggle: { minHeight: minTouchTarget + spacing.sm },
  // Con muchas semanas pasan a otra fila en vez de apretarse.
  climb: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: spacing.xs },
  climbWeek: { flexGrow: 1, flexBasis: 56, alignItems: 'center', gap: 2 },
  bar: { width: '100%', borderRadius: radius.sm / 2, backgroundColor: t.colors.chartPlanned, borderWidth: borderWidth.hairline, borderColor: t.colors.chartPlanned },
  barPast: { backgroundColor: 'transparent', borderColor: t.colors.borderStrong },
}));
