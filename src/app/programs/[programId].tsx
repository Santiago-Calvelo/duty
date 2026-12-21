import { Stack, useLocalSearchParams } from 'expo-router';

import { getProgramById } from '@/data/mock-program';
import { ProgramDetailScreen } from '@/screens/program-detail';

export default function Route() {
  const { programId, section } = useLocalSearchParams<{ programId: string; section?: string }>();
  const program = getProgramById(programId);
  return (
    <>
      <Stack.Screen options={{ title: program ? program.name : 'Programa no encontrado' }} />
      <ProgramDetailScreen program={program} initialSection={section} />
    </>
  );
}
