import { useLocalSearchParams } from 'expo-router';

import { RoutineDetailScreen } from '@/screens/routine-detail';

export default function Route() {
  const { routineId } = useLocalSearchParams<{ routineId: string }>();
  return <RoutineDetailScreen routineId={routineId} />;
}
