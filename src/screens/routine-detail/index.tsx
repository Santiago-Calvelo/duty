import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { getRoutine, type RoutineDetail } from '@/api/hevy';
import { UnauthorizedError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { RoutineExercise } from '@/components/routine/routine-exercise';
import { AppHeader } from '@/components/ui/app-header';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { borderWidth, createStyles, spacing } from '@/theme';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View>
      <AppText variant="secondary" color="textMuted">
        {label}
      </AppText>
      <AppText variant="section">{value}</AppText>
    </View>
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

  // RN-13: el calentamiento no cuenta como serie de trabajo.
  const workSets = routine.exercises.flatMap((e) => e.sets).filter((s) => s.type !== 'warmup').length;

  return (
    <Screen includeBottomInset header={<AppHeader variant="detail" title={routine.title} subtitle="From Hevy" onBack={goBack} />}>
      <View style={styles.stats}>
        <Stat label="Exercises" value={routine.exercises.length} />
        <Stat label="Work sets" value={workSets} />
      </View>
      <View style={styles.list}>
        {routine.exercises.map((e) => (
          <RoutineExercise key={e.index} exercise={e} />
        ))}
      </View>
    </Screen>
  );
}

const useStyles = createStyles((t) => ({
  stats: { flexDirection: 'row', gap: spacing.xxl, paddingBottom: spacing.md, borderBottomWidth: borderWidth.hairline, borderColor: t.colors.border },
  list: { gap: spacing.xl },
}));
