import { useLocalSearchParams } from 'expo-router';

import { ProgramDetailScreen } from '@/screens/program-detail';

export default function Route() {
  const { programId, section } = useLocalSearchParams<{ programId: string; section?: string }>();
  return <ProgramDetailScreen programId={programId} initialSection={section} />;
}
