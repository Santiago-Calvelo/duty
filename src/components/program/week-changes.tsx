import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { WeekExercise, WeekReview } from '@/api/programs';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { weekday } from '@/domain/format';
import { prescription, weekChange } from '@/domain/program';
import { borderWidth, createStyles, minTouchTarget, spacing, useTheme } from '@/theme';

/** Lo que cambia esta semana. Lo que sigue igual queda plegado: no hay nada que revisar ahí. */
export function WeekChanges({ review, details, onSelect }: { review: WeekReview; details: string; onSelect: (exercise: WeekExercise) => void }) {
  const [showSame, setShowSame] = useState(false);
  const rows = review.exercises.map((exercise) => ({ exercise, change: weekChange(exercise) }));
  const changes = rows.filter((r) => r.change);
  const same = rows.filter((r) => !r.change);
  const title = changes.length ? `${changes.length} ${changes.length === 1 ? 'change' : 'changes'} this week` : review.week === 1 ? 'Week 1 uses your routines as they are' : 'Nothing changes this week';
  const list = (items: typeof rows) => items.map(({ exercise, change }) => <ExerciseRow key={`${exercise.routineId}/${exercise.position}`} exercise={exercise} change={change} onPress={() => onSelect(exercise)} />);

  return (
    <Surface>
      <SectionHeader title={title} subtitle={`${details}${changes.length ? '. Tap one to adjust it.' : ''}`} />
      {list(changes)}
      {showSame ? list(same) : null}
      {same.length ? <Button label={showSame ? 'Hide what stays the same' : `See ${same.length} that ${same.length === 1 ? 'stays' : 'stay'} the same`} variant="secondary" onPress={() => setShowSame(!showSame)} style={{ marginTop: spacing.sm }} /> : null}
    </Surface>
  );
}

function ExerciseRow({ exercise: e, change, onPress }: { exercise: WeekExercise; change: string | null; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const where = `${e.routine} · ${e.days.map(weekday).join(', ')}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${e.title}, ${where}. ${change ?? 'No change'}. ${prescription(e)}`} accessibilityHint="Adjusts this exercise" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.texts}>
        <AppText variant="bodyStrong">{e.title}</AppText>
        <AppText variant="secondary" color="textMuted">
          {where}
        </AppText>
        <AppText variant="secondary" color="textMuted">
          {prescription(e)}
        </AppText>
      </View>
      {change ? (
        <AppText variant="bodyStrong" color="success" style={styles.change}>
          {change}
        </AppText>
      ) : null}
      <Icon name="chevronRight" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  row: { minHeight: minTouchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm, borderBottomWidth: borderWidth.hairline, borderColor: t.colors.border },
  texts: { flex: 1, gap: 2 },
  change: { flexShrink: 0, maxWidth: '45%', textAlign: 'right' },
  pressed: { opacity: 0.8 },
}));
