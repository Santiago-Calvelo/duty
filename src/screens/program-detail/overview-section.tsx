import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { deleteProgram, publishWeek } from '@/api/programs';
import { MesocycleChart } from '@/components/charts/mesocycle-chart';
import { Icon } from '@/components/icons/icon';
import { HevyWeekCard } from '@/components/program/hevy-week-card';
import { SessionCard } from '@/components/program/session-card';
import { AppText } from '@/components/ui/app-text';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { MetricCard } from '@/components/ui/metric-card';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { Surface } from '@/components/ui/surface';
import { weekShortLabel } from '@/domain/format';
import { sessionsForWeek, totalPlannedSets } from '@/domain/metrics';
import { currentMesocycle } from '@/domain/program';
import type { Program } from '@/domain/types';
import { spacing, useTheme } from '@/theme';

export interface OverviewSectionProps {
  program: Program;
  onChanged: () => Promise<unknown>;
  onDeleted: () => void;
}

export function OverviewSection({ program, onChanged, onDeleted }: OverviewSectionProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const inHevy = program.routines.some((r) => r.published);

  // Restaurar reemplaza lo que haya en Hevy, también lo que el usuario cambió allí: el aviso lo dice.
  const restore = async () => {
    const results = await publishWeek(program.id, 0, program.routines.map((r) => r.id)).catch(() => null);
    const failed = results?.filter((r) => r.status !== 'synced').map((r) => r.title);
    setError(!results ? 'Could not reach the server. Try again.' : failed?.length ? `Could not restore: ${failed.join(', ')}. Try again in 5 minutes.` : null);
    await onChanged();
  };
  const remove = () => deleteProgram(program.id).then(onDeleted, () => setError('Could not delete the program. Try again.'));

  const currentSessions = sessionsForWeek(program, program.currentWeek);
  return (
    <View style={styles.stack}>
      <HevyWeekCard program={program} onChanged={onChanged} />

      {program.objective ? (
        <Surface style={styles.objective}>
          <Icon name="target" size={24} color={colors.highlight} />
          <View style={styles.objectiveText}>
            <AppText variant="section" accessibilityRole="header">
              Objective
            </AppText>
            <AppText variant="body" color="textMuted">
              {program.objective}
            </AppText>
          </View>
        </Surface>
      ) : null}

      <View style={styles.metrics}>
        <MetricCard layout="stacked" icon="calendar" label="Duration" value={String(program.weeks.length)} unit="weeks" />
        <MetricCard layout="stacked" icon="layers" label="Frequency" value={String(currentSessions.length)} unit="sessions / wk" />
        <MetricCard layout="stacked" icon="dumbbell" label="Total volume" value={String(totalPlannedSets(program))} unit="planned sets" />
      </View>

      <Surface style={styles.card}>
        <SectionHeader title="Mesocycle progression" />
        <MesocycleChart program={currentMesocycle(program)} />
      </Surface>

      <Surface style={styles.card}>
        <SectionHeader
          title={program.phase === 'active' ? 'Current week' : program.phase === 'upcoming' ? 'First week' : 'Last week'}
          subtitle={`${weekShortLabel(program.currentWeek)} · ${program.mesocycles[program.weeks[program.currentWeek - 1].mesocycle].name}`}
          leading={<Icon name="calendar" size={24} color={colors.highlight} />}
          trailing={<StatusIndicator status={program.weeks[program.currentWeek - 1].status} appearance="chip" />}
        />
        <View style={styles.sessions}>
          {currentSessions.map((s) => (
            <SessionCard
              key={s.id}
              session={s}
              onPress={() => router.push({ pathname: '/programs/[programId]/sessions/[sessionId]', params: { programId: program.id, sessionId: s.id } })}
              accessibilityHint="Opens the planned routine"
            />
          ))}
        </View>
      </Surface>

      {error ? (
        <AppText color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      {inHevy ? (
        <ConfirmButton
          label="Restore original routines"
          message="Your routines in Hevy go back to how they were when you created this program. Any change made to them in Hevy since then is lost. The program stays in Duty."
          confirmLabel="Restore in Hevy"
          onConfirm={restore}
        />
      ) : null}
      <ConfirmButton
        label="Delete program"
        message={`The plan is deleted and cannot be recovered.${inHevy ? ' Your routines in Hevy keep the last week you sent: restore the originals first if you want them back.' : ''}`}
        confirmLabel="Delete program"
        onConfirm={remove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  objective: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  objectiveText: { flex: 1, gap: spacing.xxs },
  metrics: { flexDirection: 'row', gap: spacing.sm },
  card: { gap: spacing.sm },
  sessions: { gap: spacing.xs },
});
