import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { UnavailableState } from '@/components/ui/unavailable-state';

/** Análisis: pendiente. Ofrece solo una acción disponible (ver los programas). */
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
            label="View programs"
            variant="secondary"
            onPress={() => router.push('/programs')}
          />
        }
      />
    </Screen>
  );
}
