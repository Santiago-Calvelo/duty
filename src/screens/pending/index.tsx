import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { mockProgram } from '@/data/mock-program';

/** Análisis: pendiente. Ofrece solo una acción disponible (ver el programa activo). */
export function AnalysisScreen() {
  const router = useRouter();
  return (
    <Screen>
      <AppText variant="screenTitle" accessibilityRole="header">
        Analysis
      </AppText>
      <UnavailableState
        icon="analytics"
        title="Analysis not available yet"
        message="This section has not been built yet. Planned volume progression is in the program details."
        action={
          <Button
            label="View active program"
            variant="secondary"
            onPress={() => router.push({ pathname: '/programs/[programId]', params: { programId: mockProgram.id } })}
          />
        }
      />
    </Screen>
  );
}
