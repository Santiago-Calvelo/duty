import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { RoutineSummary } from '@/api/hevy';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { SurfaceFill } from '@/components/ui/surface-fill';
import { formatMuscle, weekdayName } from '@/domain/format';
import { arrangeWeek, suggestDay, trainedOnce, type WeekDays } from '@/domain/planner';
import type { useHevyData } from '@/screens/hevy/use-hevy-data';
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

const exercises = (n: number) => `${n} ${n === 1 ? 'exercise' : 'exercises'}`;

/** Paso 2: se eligen rutinas y la semana se arma sola. Los días se pueden cambiar. */
export function WeekStep({ hevy, week, onChange }: { hevy: ReturnType<typeof useHevyData>; week: WeekPlan; onChange: (week: WeekPlan) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [openDay, setOpenDay] = useState<number | null>(null);
  const { picked, days } = week;
  const { sync, routines, hasMore, loadingMore, loadMore, failed } = hevy;

  const toggleRoutine = (r: RoutineSummary) => {
    const adding = !picked.some((p) => p.id === r.id);
    const next = adding ? [...picked, r] : picked.filter((p) => p.id !== r.id);
    if (!week.edited || !next.length) return onChange({ picked: next, days: arrangeWeek(next), edited: false });
    // Con días elegidos a mano, los demás no se mueven: la rutina nueva va al primer día libre.
    const { [r.id]: _, ...rest } = days;
    const free = [1, 2, 3, 4, 5, 6, 7].find((d) => !Object.values(rest).flat().includes(d)) ?? 1;
    onChange({ picked: next, days: adding ? { ...rest, [r.id]: [free] } : rest, edited: true });
  };
  const toggleDay = (id: string, day: number) => {
    const current = days[id] ?? [];
    onChange({ ...week, days: { ...days, [id]: current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort() }, edited: true });
  };

  const once = trainedOnce(picked, days);
  const suggestion = once.length ? suggestDay(picked, days) : null;
  const empty = failed ? 'Could not load your routines. Check your connection and open this screen again.' : !sync || sync.status === 'running' ? 'Syncing your routines…' : 'You have no routines in Hevy yet. Create one there and come back.';

  return (
    <>
      {routines.length ? (
        <View style={styles.group}>
          <AppText color="textMuted">Choose the routines to train. Duty places them in the week.</AppText>
          <View style={styles.pills}>
            {routines.map((r) => (
              <Pill key={r.id} label={r.title} checked={picked.some((p) => p.id === r.id)} onPress={() => toggleRoutine(r)} />
            ))}
          </View>
        </View>
      ) : (
        <AppText color="textMuted" accessibilityLiveRegion="polite">
          {empty}
        </AppText>
      )}
      {hasMore ? <Button label="Load more routines" variant="secondary" loading={loadingMore} onPress={loadMore} /> : null}

      {picked.length ? (
        <View style={styles.list}>
          {[1, 2, 3, 4, 5, 6, 7].map((day) => {
            const today = picked.filter((r) => days[r.id]?.includes(day));
            const open = openDay === day;
            return (
              <View key={day} style={styles.list}>
                <ListRow
                  icon={today.length ? 'dumbbell' : 'planned'}
                  title={weekdayName(day)}
                  lines={today.length ? today.map((r) => `${r.title}, ${exercises(r.exerciseCount)}`) : ['Rest']}
                  end={open ? 'chevronDown' : 'edit'}
                  expanded={open}
                  accessibilityHint="Changes the routines of this day"
                  onPress={() => setOpenDay(open ? null : day)}
                />
                {open ? (
                  <View style={[styles.pills, styles.dayPills]}>
                    {picked.map((r) => (
                      <Pill key={r.id} label={r.title} context={weekdayName(day)} checked={days[r.id]?.includes(day) ?? false} onPress={() => toggleDay(r.id, day)} />
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {once.length ? (
        <View style={styles.warning}>
          <Icon name="warning" size={22} color={colors.warning} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{`${names(once)} ${once.length > 1 || once[0].endsWith('s') ? 'train' : 'trains'} once a week`}</AppText>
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

function Pill({ label, context, checked, onPress }: { label: string; context?: string; checked: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { edge } = useTheme();
  const tone = checked ? 'selected' : 'control';
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={context ? `${label}, ${context}` : label} accessibilityState={{ checked }} aria-checked={checked} onPress={onPress} style={({ pressed }) => [styles.pill, edge(tone), pressed && { opacity: 0.85 }]}>
      <SurfaceFill tone={tone} />
      <AppText variant="label" color={checked ? 'textOnPrimary' : 'textPrimary'} style={styles.pillText}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = createStyles(() => ({
  group: { gap: spacing.sm },
  list: { gap: spacing.xs },
  flex: { flex: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  dayPills: { paddingBottom: spacing.xs },
  pill: { flexGrow: 1, minWidth: 88, maxWidth: '100%', minHeight: minTouchTarget, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: borderWidth.hairline, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pillText: { textAlign: 'center' },
  warning: { flexDirection: 'row', gap: spacing.sm },
  link: { minHeight: minTouchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
}));
