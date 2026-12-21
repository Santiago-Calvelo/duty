import { useRouter } from 'expo-router';

import { ProgramCard } from '@/components/program/program-card';
import { AppText } from '@/components/ui/app-text';
import { MockDataNotice } from '@/components/ui/mock-data-notice';
import { Screen } from '@/components/ui/screen';
import { mockPrograms } from '@/data/mock-program';
import { mesocycleLabel } from '@/domain/format';
import { useProgramHeroImage } from '@/hooks/use-program-hero-image';

/** Programa: lista de programas. En esta versión solo existe el programa activo de ejemplo. */
export function ProgramsScreen() {
  const router = useRouter();
  const heroImage = useProgramHeroImage();
  return (
    <Screen>
      <AppText variant="screenTitle" accessibilityRole="header">
        Programa
      </AppText>
      {mockPrograms.map((program) => (
        <ProgramCard
          key={program.id}
          eyebrow="Programa activo"
          name={program.name}
          context={`${mesocycleLabel(program.mesocycleNumber)} · Semana ${program.currentWeek} de ${program.weeks.length}`}
          image={heroImage}
          onPress={() => router.push({ pathname: '/programs/[programId]', params: { programId: program.id } })}
        />
      ))}
      <AppText variant="secondary" color="textMuted">
        Crear y editar programas todavía no está disponible.
      </AppText>
      <MockDataNotice />
    </Screen>
  );
}
