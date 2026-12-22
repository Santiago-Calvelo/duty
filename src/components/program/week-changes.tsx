import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { WeekExercise, WeekReview } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { weekday } from '@/domain/format';
import { prescription, weekChange } from '@/domain/program';
import { borderWidth, createStyles, minTouchTarget, spacing } from '@/theme';

export interface WeekChangesProps {
  review: WeekReview;
  /** Esfuerzo de la semana, en palabras. */
  effort: string | null;
  isCurrent: boolean;
  /** Sin función, la semana ya pasó y solo se mira. */
  onSelect?: (exercise: WeekExercise) => void;
  onOpenSession: (routineId: string) => void;
}

/** Lo que cambia en una semana, por rutina. Lo que sigue igual queda plegado: no hay nada que revisar ahí. */
export function WeekChanges({ review, effort, isCurrent, onSelect, onOpenSession }: WeekChangesProps) {
  const [showSame, setShowSame] = useState(false);
  const styles = useStyles();
  const rows = review.exercises.map((exercise) => ({ exercise, change: weekChange(exercise) }));
  const count = rows.filter((r) => r.change.length).length;
  const same = rows.length - count;
  // Sin cambios no hay nada que mostrar arriba: se ve la semana completa.
  const visible = showSame || !count ? rows : rows.filter((r) => r.change.length);
  const routines = [...new Set(visible.map((r) => r.exercise.routineId))];
  const when = isCurrent ? 'this week' : `in week ${review.week}`;
  const title = count ? `${count} ${count === 1 ? 'change' : 'changes'} ${when}` : review.week === 1 ? 'Your routines as they are' : `Nothing changes ${when}`;

  return (
    <View style={styles.stack}>
      <SectionHeader title={title} subtitle={effort ?? undefined} />
      {routines.map((id) => {
        const own = visible.filter((r) => r.exercise.routineId === id);
        const { routine, days } = own[0].exercise;
        return (
          <Surface key={id} style={styles.card}>
            <View style={styles.routine}>
              <AppText variant="section" accessibilityRole="header" style={styles.flex}>
                {routine}
              </AppText>
              <Pressable accessibilityRole="link" accessibilityLabel={`${routine}, ${days.map(weekday).join(', ')}. See the full routine`} onPress={() => onOpenSession(id)} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                <AppText variant="secondary" color="textMuted">
                  {days.map(weekday).join(', ')}
                </AppText>
                <AppText variant="secondaryStrong" color="primary">
                  View
                </AppText>
              </Pressable>
            </View>
            {own.map(({ exercise, change }) => (
              <ExerciseRow key={exercise.position} exercise={exercise} change={change} onPress={onSelect && (() => onSelect(exercise))} />
            ))}
          </Surface>
        );
      })}
      {count && same ? (
        <View style={styles.same}>
          <AppText style={styles.flex}>{`${same} ${same === 1 ? 'exercise stays' : 'exercises stay'} the same`}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={showSame ? 'Hide what stays the same' : 'Show what stays the same'} aria-expanded={showSame} accessibilityState={{ expanded: showSame }} onPress={() => setShowSame(!showSame)} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
            <AppText variant="bodyStrong" color="primary">
              {showSame ? 'Hide' : 'Show'}
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function ExerciseRow({ exercise: e, change, onPress }: { exercise: WeekExercise; change: string[]; onPress?: () => void }) {
  const styles = useStyles();
  const label = `${e.title}. ${change.join(', ') || 'No change'}. ${prescription(e)}`;
  const body = (
    <>
      <View style={styles.texts}>
        <AppText variant="bodyStrong">{e.title}</AppText>
        <AppText variant="secondary" color="textMuted">
          {prescription(e)}
        </AppText>
      </View>
      {change.length ? (
        <AppText variant="dataStrong" color="success" style={styles.change}>
          {change.join('\n')}
        </AppText>
      ) : null}
    </>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={styles.row}>
        {body}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Adjusts this exercise" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  stack: { gap: spacing.md },
  card: { paddingTop: spacing.xs, paddingBottom: spacing.xs },
  flex: { flex: 1 },
  routine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  link: { minHeight: minTouchTarget, minWidth: minTouchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm },
  row: { minHeight: minTouchTarget + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
  texts: { flex: 1, gap: 2 },
  change: { flexShrink: 0, maxWidth: '56%', textAlign: 'right' },
  same: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { opacity: 0.8 },
}));
