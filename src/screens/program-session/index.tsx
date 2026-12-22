import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { getSession } from '@/api/programs';
import { RoutineExercise } from '@/components/routine/routine-exercise';
import { AppHeader } from '@/components/ui/app-header';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { weekday } from '@/domain/format';
import { useApiData } from '@/hooks/use-api-data';
import { spacing } from '@/theme';

/** Una rutina tal como está planificada para una semana. Desde cada ejercicio se ajusta su progresión. */
export function ProgramSessionScreen({ programId, sessionId }: { programId: string; sessionId: string }) {
  const router = useRouter();
  const { data: session, failed, reload } = useApiData(useCallback(() => getSession(programId, sessionId), [programId, sessionId]));
  const goBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/programs/[programId]', params: { programId } }));

  return (
    <Screen includeBottomInset header={<AppHeader variant="detail" title={session?.title ?? 'Session'} subtitle={session && `Week ${session.week} · ${weekday(session.day)}`} onBack={goBack} />}>
      {session ? (
        <View style={{ gap: spacing.xl }}>
          {session.exercises.map((e) => (
            <View key={e.index} style={{ gap: spacing.sm }}>
              <RoutineExercise exercise={e} />
              <Button
                label="Plan week by week"
                icon="calendar"
                variant="secondary"
                accessibilityHint={`Changes the progression of ${e.title}`}
                onPress={() => router.push({ pathname: '/programs/[programId]/exercise', params: { programId, routineId: session.routineId, position: e.index } })}
              />
            </View>
          ))}
        </View>
      ) : failed ? (
        <UnavailableState icon="info" title="Could not open the session" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
    </Screen>
  );
}
