import { Pressable, View } from 'react-native';

import type { RoutineSummary } from '@/api/hevy';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Surface } from '@/components/ui/surface';
import { formatMuscle, weekday, weekdayName } from '@/domain/format';
import { arrangeWeek, suggestDay, trainedOnce, type WeekDays } from '@/domain/planner';
import { borderWidth, createStyles, minTouchTarget, radius, spacing, useTheme } from '@/theme';

/** Rutinas elegidas, en orden, y sus días. `edited`: el usuario movió algún día y ya no se reordena solo. */
export interface WeekPlan {
  picked: RoutineSummary[];
  days: WeekDays;
  edited: boolean;
}

/** `Chest`, `Chest and lats`, `Chest, lats and 2 more`. */
function names(muscles: string[]) {
  const [first, ...rest] = muscles.map((m) => formatMuscle(m).toLowerCase());
  const text = !rest.length ? first : rest.length === 1 ? `${first} and ${rest[0]}` : `${first}, ${rest[0]} and ${rest.length - 1} more`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const DAYS = [1, 2, 3, 4, 5, 6, 7];
const exercises = (n: number) => `${n} ${n === 1 ? 'exercise' : 'exercises'}`;

/** `Chest trains once a week`; `null` si todos entrenan dos veces o más. */
export function onceText({ picked, days }: WeekPlan): string | null {
  const once = trainedOnce(picked, days);
  return once.length ? `${names(once)} ${once.length > 1 || once[0].endsWith('s') ? 'train' : 'trains'} once a week` : null;
}

/** Agrega o quita una rutina y vuelve a repartir la semana. */
export function toggleRoutine(week: WeekPlan, r: RoutineSummary): WeekPlan {
  const { picked, days } = week;
  const adding = !picked.some((p) => p.id === r.id);
  const next = adding ? [...picked, r] : picked.filter((p) => p.id !== r.id);
  if (!week.edited || !next.length) return { picked: next, days: arrangeWeek(next), edited: false };
  // Con días elegidos a mano, los demás no se mueven: la rutina nueva va al primer día libre.
  const { [r.id]: _, ...rest } = days;
  const free = DAYS.find((d) => !Object.values(rest).flat().includes(d)) ?? 1;
  return { picked: next, days: adding ? { ...rest, [r.id]: [free] } : rest, edited: true };
}

/** La semana como calendario: una columna por día y una fila por rutina, con su nombre arriba porque suele ser largo. */
export function DaysPanel({ week, onChange }: { week: WeekPlan; onChange: (week: WeekPlan) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { picked, days } = week;
  const toggleDay = (id: string, day: number) => {
    const current = days[id] ?? [];
    onChange({ ...week, days: { ...days, [id]: current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort() }, edited: true });
  };

  const once = onceText(week);
  const suggestion = once ? suggestDay(picked, days) : null;

  return (
    <>
      <Surface padded={false} style={styles.calendar}>
        <View style={styles.week}>
          {DAYS.map((day) => (
            <AppText key={day} variant="label" color={picked.some((r) => days[r.id]?.includes(day)) ? 'textPrimary' : 'textMuted'} maxFontSizeMultiplier={1.1} style={styles.day}>
              {weekday(day)}
            </AppText>
          ))}
        </View>
        {picked.map((r) => (
          <View key={r.id} style={styles.routine}>
            <AppText variant="bodyStrong">{r.title}</AppText>
            <AppText variant="secondary" color="textMuted">
              {exercises(r.exerciseCount)}
            </AppText>
            <View style={styles.week}>
              {DAYS.map((day) => {
                const checked = days[r.id]?.includes(day) ?? false;
                return (
                  <Pressable key={day} accessibilityRole="checkbox" accessibilityLabel={`${r.title}, ${weekdayName(day)}`} accessibilityState={{ checked }} aria-checked={checked} onPress={() => toggleDay(r.id, day)} style={({ pressed }) => [styles.cell, checked && styles.checked, pressed && { opacity: 0.8 }]}>
                    {checked ? <Icon name="dumbbell" size={20} color={colors.textOnPrimary} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </Surface>
      <AppText variant="secondary" color="textMuted">
        Tap a day to add or remove a routine.
      </AppText>

      {once ? (
        <View style={styles.warning}>
          <Icon name="warning" size={22} color={colors.warning} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{once}</AppText>
            <AppText variant="secondary" color="textMuted">
              Twice a week is the usual guideline.
            </AppText>
            {suggestion ? (
              <Pressable accessibilityRole="button" onPress={() => toggleDay(suggestion.routine.id, suggestion.day)} style={({ pressed }) => [styles.link, pressed && { opacity: 0.8 }]}>
                <AppText variant="bodyStrong" color="primary">
                  {`Add ${suggestion.routine.title} on ${weekdayName(suggestion.day)}`}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </>
  );
}

const useStyles = createStyles((t) => ({
  flex: { flex: 1 },
  calendar: { padding: spacing.sm },
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, textAlign: 'center' },
  routine: { gap: spacing.xxs, paddingTop: spacing.sm, marginTop: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
  cell: { flex: 1, minHeight: minTouchTarget, borderRadius: radius.sm, borderWidth: borderWidth.hairline, borderColor: t.colors.border, backgroundColor: t.colors.controlFill, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  warning: { flexDirection: 'row', gap: spacing.sm },
  link: { minHeight: minTouchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
}));
