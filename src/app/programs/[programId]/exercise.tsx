import { useLocalSearchParams } from 'expo-router';

import { ProgramExerciseScreen } from '@/screens/program-exercise';

export default function Route() {
  const { programId, routineId, position } = useLocalSearchParams<{ programId: string; routineId: string; position: string }>();
  return <ProgramExerciseScreen programId={programId} routineId={routineId} position={Number(position)} />;
}
