import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { getRoutine, type RoutineDetail, type RoutineExercise, type RoutineSet } from '@/api/hevy';
import { UnauthorizedError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { Icon } from '@/components/icons/icon';
import { AppHeader } from '@/components/ui/app-header';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Surface } from '@/components/ui/surface';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatRest } from '@/domain/format';
import { createStyles, spacing, useTheme } from '@/theme';

const SET_LABEL: Record<string, string> = { warmup: 'Warm-up', dropset: 'Drop set', failure: 'To failure' };

const num = (n: number) => String(Math.round(n * 100) / 100);

/** `Set 2 · 6–8 reps · 80 kg`; los valores ausentes no se muestran (nunca como 0). */
function setLine(s: RoutineSet, position: number): string {
  const parts = [`Set ${position}`];
  if (SET_LABEL[s.type]) parts.push(SET_LABEL[s.type]);
  if (s.repRange) parts.push(`${s.repRange.start ?? '?'}–${s.repRange.end ?? '?'} reps`);
  else if (s.reps != null) parts.push(`${s.reps} reps`);
  if (s.weightKg != null) parts.push(`${num(s.weightKg)} kg`);
  if (s.durationSeconds != null) parts.push(formatRest(s.durationSeconds));
  if (s.distanceMeters != null) parts.push(`${num(s.distanceMeters)} m`);
  if (s.rpe != null) parts.push(`RPE ${num(s.rpe)}`);
  return parts.join(' · ');
}

function ExerciseCard({ exercise }: { exercise: RoutineExercise }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Surface tone="inset" style={styles.exercise}>
      <AppText variant="section">{exercise.title}</AppText>
      <View style={styles.meta}>
        <Icon name="inProgress" size={16} color={colors.highlight} />
        <AppText variant="secondary" color="textMuted">
          {exercise.restSeconds != null ? `Rest ${formatRest(exercise.restSeconds)}` : 'No rest set'}
          {exercise.supersetId != null ? ` · Superset ${exercise.supersetId + 1}` : ''}
        </AppText>
      </View>
      {exercise.sets.map((s, i) => (
        <AppText key={s.index} variant="body">
          {setLine(s, i + 1)}
        </AppText>
      ))}
      {exercise.notes.map((n, i) => (
        <AppText key={i} variant="secondary" color="textMuted">
          {n}
        </AppText>
      ))}
    </Surface>
  );
}

/** Detalle de una rutina de Hevy: ejercicios con su descanso y sus sets. Solo lectura. */
export function RoutineDetailScreen({ routineId }: { routineId: string }) {
  const router = useRouter();
  const { signOut } = useAuth();
  const styles = useStyles();
  const [routine, setRoutine] = useState<RoutineDetail | null>(null);
  const [state, setState] = useState<'loading' | 'error'>('loading');

  useEffect(() => {
    getRoutine(routineId)
      .then(setRoutine)
      .catch((err) => (err instanceof UnauthorizedError ? signOut() : setState('error')));
  }, [routineId, signOut]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/hevy'));

  if (!routine) {
    return (
      <Screen includeBottomInset header={<AppHeader variant="detail" title="Routine" onBack={goBack} />}>
        {state === 'error' ? (
          <UnavailableState icon="info" title="Routine not found" message="This routine does not exist or is no longer in your Hevy account." action={<Button label="Back" onPress={goBack} />} />
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen includeBottomInset header={<AppHeader variant="detail" title={routine.title} subtitle={`${routine.exercises.length} exercises · read-only from Hevy`} onBack={goBack} />}>
      <View style={styles.list}>
        {routine.exercises.map((e) => (
          <ExerciseCard key={e.index} exercise={e} />
        ))}
      </View>
    </Screen>
  );
}

const useStyles = createStyles(() => ({
  list: { gap: spacing.sm },
  exercise: { gap: spacing.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
}));
