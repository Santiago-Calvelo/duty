import { useLocalSearchParams } from 'expo-router';

import { ProgramSessionScreen } from '@/screens/program-session';

export default function Route() {
  const { programId, sessionId } = useLocalSearchParams<{ programId: string; sessionId: string }>();
  return <ProgramSessionScreen programId={programId} sessionId={sessionId} />;
}
