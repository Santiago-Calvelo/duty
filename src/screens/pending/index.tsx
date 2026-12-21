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
        Análisis
      </AppText>
      <UnavailableState
        icon="analytics"
        title="Análisis no disponible todavía"
        message="Esta sección aún no se ha construido. La progresión de volumen planificado está en el detalle del programa."
        action={
          <Button
            label="Ver programa activo"
            variant="secondary"
            onPress={() => router.push({ pathname: '/programs/[programId]', params: { programId: mockProgram.id } })}
          />
        }
      />
    </Screen>
  );
}

/** Hevy: pendiente. No hay integración ni cuenta conectada; no se simula ninguna. */
export function HevyScreen() {
  return (
    <Screen>
      <AppText variant="screenTitle" accessibilityRole="header">
        Hevy
      </AppText>
      <UnavailableState
        icon="link"
        title="Conexión con Hevy no disponible"
        message="Duty todavía no se conecta con Hevy. Los datos que ves en la app son de ejemplo y no se sincronizan con ninguna cuenta."
      />
    </Screen>
  );
}
