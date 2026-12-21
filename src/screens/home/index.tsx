import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';


import { VolumeChart } from '@/components/charts/volume-chart';
import { ProgramCard } from '@/components/program/program-card';
import { SessionCard } from '@/components/program/session-card';
import { AppHeader } from '@/components/ui/app-header';
import { MetricCard } from '@/components/ui/metric-card';
import { MockDataNotice } from '@/components/ui/mock-data-notice';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { Surface } from '@/components/ui/surface';
import { mockProgram } from '@/data/mock-program';
import { formatSignedPercent, mesocycleLabel, weekAxisLabel } from '@/domain/format';
import { getWeek, nextSession, weeklyVolumeChange } from '@/domain/metrics';
import { useProgramHeroImage } from '@/hooks/use-program-hero-image';
import { spacing } from '@/theme';

/** Inicio. Orden del mockup: marca, programa activo, métricas, progresión de volumen, próxima sesión. */
export function HomeScreen() {
  const router = useRouter();
  const heroImage = useProgramHeroImage();
  const program = mockProgram;
  const week = getWeek(program, program.currentWeek);
  const volumeChange = weeklyVolumeChange(program, program.currentWeek);
  const volumeChangeText = formatSignedPercent(volumeChange);
  const next = nextSession(program);

  const openProgram = (section?: 'sesiones') =>
    router.push({ pathname: '/programs/[programId]', params: { programId: program.id, ...(section ? { section } : {}) } });

  return (
    <Screen backdrop="rays" header={<AppHeader variant="brand" onProfile={() => router.push('/profile')} />}>
      <ProgramCard
        eyebrow="Programa activo"
        name={program.name}
        context={`${mesocycleLabel(program.mesocycleNumber)} · Semana ${program.currentWeek} de ${program.weeks.length}`}
        image={heroImage}
        onPress={() => openProgram()}
      />

      {week ? (
        <View style={styles.metrics}>
          <MetricCard
            icon="layers"
            label="Volumen"
            value={String(week.plannedSets)}
            unit="sets / semana"
            delta={
              volumeChange != null && volumeChangeText
                ? {
                    text: volumeChangeText,
                    direction: volumeChange > 0 ? 'up' : volumeChange < 0 ? 'down' : 'flat',
                    reference: `vs ${weekAxisLabel(program.currentWeek - 1)}`,
                  }
                : null
            }
          />
          {program.currentIntensity ? (
            <MetricCard
              icon="target"
              label="Intensidad"
              value={`${program.currentIntensity.value}%`}
              unit="1RM · planificada"
            />
          ) : null}
        </View>
      ) : null}

      <Surface style={styles.chart}>
        <SectionHeader title="Progresión de volumen" />
        <VolumeChart program={program} />
      </Surface>

      {next ? (
        <Surface style={styles.next}>
          <SectionHeader title="Próxima sesión" trailing={next.isToday ? <StatusIndicator status="today" /> : undefined} />
          <SessionCard
            session={next}
            variant="featured"
            onPress={() => openProgram('sesiones')}
            accessibilityHint="Abre las sesiones del programa"
          />
        </Surface>
      ) : null}

      <MockDataNotice />
    </Screen>
  );
}

const styles = StyleSheet.create({
  next: { gap: spacing.sm },
  metrics: { flexDirection: 'row', gap: spacing.sm },
  chart: { gap: spacing.sm },
});
