import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { getProgram, getPrograms } from '@/api/programs';
import { VolumeChart } from '@/components/charts/volume-chart';
import { HevyWeekCard } from '@/components/program/hevy-week-card';
import { ProgramCard } from '@/components/program/program-card';
import { SessionCard } from '@/components/program/session-card';
import { AppHeader } from '@/components/ui/app-header';
import { Button } from '@/components/ui/button';
import { MetricCard } from '@/components/ui/metric-card';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { Surface } from '@/components/ui/surface';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatShortDate, formatSignedPercent, weekAxisLabel } from '@/domain/format';
import { getWeek, nextSession, weeklyVolumeChange } from '@/domain/metrics';
import { currentMesocycle, pickActive, programContext, toProgram } from '@/domain/program';
import type { Program } from '@/domain/types';
import { useApiData } from '@/hooks/use-api-data';
import { useProgramHeroImage } from '@/hooks/use-program-hero-image';
import { spacing } from '@/theme';

async function loadActive(): Promise<Program | null> {
  const today = new Date();
  const active = pickActive(await getPrograms(), today);
  return active ? toProgram(await getProgram(active.id), today) : null;
}

/** Inicio. Orden del mockup: marca, programa activo, métricas, progresión de volumen, próxima sesión. */
export function HomeScreen() {
  const router = useRouter();
  const { data: program, failed, reload } = useApiData(loadActive);

  return (
    <Screen backdrop="rays" header={<AppHeader variant="brand" onProfile={() => router.push('/profile')} />}>
      {program ? <ActiveProgram key={program.id} program={program} onChanged={reload} /> : null}
      {program === null ? (
        <UnavailableState
          icon="layers"
          title="No program yet"
          message="Plan your Hevy routines week by week: weight, reps, RIR and deloads."
          action={<Button label="New program" onPress={() => router.push('/programs/new')} />}
        />
      ) : null}
      {failed && program === undefined ? (
        <UnavailableState icon="info" title="Could not reach the server" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
    </Screen>
  );
}

function ActiveProgram({ program, onChanged }: { program: Program; onChanged: () => Promise<unknown> }) {
  const router = useRouter();
  const heroImage = useProgramHeroImage();
  const week = getWeek(program, program.currentWeek);
  const volumeChange = weeklyVolumeChange(program, program.currentWeek);
  const volumeChangeText = formatSignedPercent(volumeChange);
  const next = nextSession(program);

  return (
    <>
      <ProgramCard
        eyebrow="Active program"
        name={program.name}
        context={programContext(program, new Date(), formatShortDate)}
        image={heroImage}
        onPress={() => router.push({ pathname: '/programs/[programId]', params: { programId: program.id } })}
      />

      <HevyWeekCard program={program} onChanged={onChanged} />

      {week ? (
        <View style={styles.metrics}>
          <MetricCard
            icon="layers"
            label="Volume"
            value={String(week.plannedSets)}
            unit="sets / week"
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
          {week.rir ? (
            <MetricCard
              icon="target"
              label="Effort"
              value={week.rir.min === week.rir.max ? String(week.rir.min) : `${week.rir.min}–${week.rir.max}`}
              unit="RIR · planned"
            />
          ) : null}
        </View>
      ) : null}

      <Surface style={styles.chart}>
        <SectionHeader title="Volume progression" />
        <VolumeChart program={currentMesocycle(program)} />
      </Surface>

      {next ? (
        <Surface style={styles.next}>
          <SectionHeader title="Next session" trailing={next.isToday ? <StatusIndicator status="today" /> : undefined} />
          <SessionCard
            session={next}
            variant="featured"
            onPress={() => router.push({ pathname: '/programs/[programId]/sessions/[sessionId]', params: { programId: program.id, sessionId: next.id } })}
            accessibilityHint="Opens the planned routine"
          />
        </Surface>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  next: { gap: spacing.sm },
  metrics: { flexDirection: 'row', gap: spacing.sm },
  chart: { gap: spacing.sm },
});
