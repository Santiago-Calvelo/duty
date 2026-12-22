import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SessionCard } from '@/components/program/session-card';
import { IconButton } from '@/components/ui/icon-button';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { formatRir } from '@/domain/format';
import { getWeek, sessionsForWeek } from '@/domain/metrics';
import type { Program } from '@/domain/types';
import { spacing } from '@/theme';

export interface SessionsSectionProps {
  program: Program;
  week: number;
  onWeekChange: (week: number) => void;
}

/** Sesiones de una semana. Un programa puede tener decenas de semanas: se recorren de a una. */
export function SessionsSection({ program, week, onWeekChange }: SessionsSectionProps) {
  const router = useRouter();
  const plan = getWeek(program, week)!;
  const details = [program.mesocycles[plan.mesocycle].name, plan.deload ? 'Deload' : null, formatRir(plan.rir), week === program.currentWeek ? 'current' : null];

  return (
    <Surface style={styles.card}>
      <SectionHeader
        title={`Week ${week}`}
        subtitle={details.filter(Boolean).join(' · ')}
        leading={<IconButton icon="chevronLeft" accessibilityLabel="Previous week" disabled={week === 1} onPress={() => onWeekChange(week - 1)} />}
        trailing={<IconButton icon="chevronRight" accessibilityLabel="Next week" disabled={week === program.weeks.length} onPress={() => onWeekChange(week + 1)} />}
      />
      <View style={styles.list}>
        {sessionsForWeek(program, week).map((s) => (
          <SessionCard
            key={s.id}
            session={s}
            onPress={() => router.push({ pathname: '/programs/[programId]/sessions/[sessionId]', params: { programId: program.id, sessionId: s.id } })}
            accessibilityHint="Opens the planned routine"
          />
        ))}
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  list: { gap: spacing.xs },
});
