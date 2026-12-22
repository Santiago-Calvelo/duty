import { useRouter } from 'expo-router';

import { getPrograms } from '@/api/programs';
import { ProgramCard } from '@/components/program/program-card';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatShortDate } from '@/domain/format';
import { pickActive, programContext } from '@/domain/program';
import { useApiData } from '@/hooks/use-api-data';
import { useProgramHeroImage } from '@/hooks/use-program-hero-image';

/** Programas del usuario, del más nuevo al más viejo, y el acceso para crear uno. */
export function ProgramsScreen() {
  const router = useRouter();
  const heroImage = useProgramHeroImage();
  const { data: programs, failed } = useApiData(getPrograms);
  const today = new Date();
  const active = programs && pickActive(programs, today);
  const create = <Button label="New program" onPress={() => router.push('/programs/new')} />;

  return (
    <Screen>
      <AppText variant="screenTitle" accessibilityRole="header">
        Programs
      </AppText>
      {programs?.map((program) => (
        <ProgramCard
          key={program.id}
          eyebrow={program === active ? 'Active program' : 'Program'}
          name={program.name}
          context={programContext(program, today, formatShortDate)}
          image={heroImage}
          onPress={() => router.push({ pathname: '/programs/[programId]', params: { programId: program.id } })}
        />
      ))}
      {programs?.length ? create : null}
      {programs?.length === 0 ? (
        <UnavailableState icon="layers" title="Plan your training weeks" message="Choose your Hevy routines, set the blocks and decide when weight, reps and RIR change. Duty updates the routines in Hevy each week." action={create} />
      ) : null}
      {failed && !programs ? <UnavailableState icon="info" title="Could not reach the server" message="Check your connection and open this tab again." /> : null}
    </Screen>
  );
}
