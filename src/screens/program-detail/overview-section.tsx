import { StyleSheet, View } from 'react-native';

import { MesocycleChart } from '@/components/charts/mesocycle-chart';
import { Icon } from '@/components/icons/icon';
import { SessionCard } from '@/components/program/session-card';
import { AppText } from '@/components/ui/app-text';
import { MetricCard } from '@/components/ui/metric-card';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { Surface } from '@/components/ui/surface';
import { weekShortLabel } from '@/domain/format';
import { sessionsForWeek, totalPlannedSets } from '@/domain/metrics';
import type { Program } from '@/domain/types';
import { spacing, useTheme } from '@/theme';

export function OverviewSection({ program }: { program: Program }) {
  const { colors } = useTheme();
  const currentSessions = sessionsForWeek(program, program.currentWeek);
  return (
    <View style={styles.stack}>
      <Surface style={styles.objective}>
        <Icon name="target" size={24} color={colors.highlight} />
        <View style={styles.objectiveText}>
          <AppText variant="section" accessibilityRole="header">
            Objetivo del bloque
          </AppText>
          <AppText variant="body" color="textMuted">
            {program.objective}
          </AppText>
        </View>
      </Surface>

      <View style={styles.metrics}>
        <MetricCard layout="stacked" icon="calendar" label="Duración" value={String(program.weeks.length)} unit="semanas" />
        <MetricCard layout="stacked" icon="layers" label="Frecuencia" value={String(program.sessionsPerWeek)} unit="sesiones / sem" />
        <MetricCard layout="stacked" icon="dumbbell" label="Volumen total" value={String(totalPlannedSets(program))} unit="sets planificados" />
      </View>

      <Surface style={styles.card}>
        <SectionHeader title="Progresión del mesociclo" />
        <MesocycleChart program={program} />
      </Surface>

      <Surface style={styles.card}>
        <SectionHeader
          title="Semana actual"
          subtitle={`${weekShortLabel(program.currentWeek)} · ${program.phase}`}
          leading={<Icon name="calendar" size={24} color={colors.highlight} />}
          trailing={<StatusIndicator status="in-progress" appearance="chip" />}
        />
        <View style={styles.sessions}>
          {currentSessions.map((s) => (
            <SessionCard key={s.id} session={s} />
          ))}
        </View>
      </Surface>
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
