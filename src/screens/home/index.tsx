import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { getAnalysis, getProgram, getPrograms, type Analysis } from '@/api/programs';
import { ScopeControl, type ScopeTab } from '@/components/charts/scope-control';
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
import { pickActive, programContext, toProgram } from '@/domain/program';
import type { Program } from '@/domain/types';
import { useApiData } from '@/hooks/use-api-data';
import { useProgramHeroImage } from '@/hooks/use-program-hero-image';
import { spacing } from '@/theme';

interface Data {
  program: Program;
  analysis: Analysis;
}

async function loadActive(): Promise<Data | null> {
  const today = new Date();
  const active = pickActive(await getPrograms(), today);
  if (!active) return null;
  const [program, analysis] = await Promise.all([getProgram(active.id), getAnalysis(active.id)]);
  return { program: toProgram(program, today), analysis };
}

/** Inicio. Orden del mockup: marca, programa activo, métricas, progresión de volumen, próxima sesión. */
export function HomeScreen() {
  const router = useRouter();
  const { data, failed, reload } = useApiData(loadActive);

  return (
    <Screen backdrop="rays" header={<AppHeader variant="brand" onProfile={() => router.push('/profile')} />}>
      {data ? <ActiveProgram key={data.program.id} {...data} onChanged={reload} /> : null}
      {data === null ? (
        <UnavailableState
          icon="layers"
          title="No program yet"
          message="Plan your Hevy routines week by week: weight, reps, RIR and deloads."
          action={<Button label="New plan" onPress={() => router.push('/programs/new')} />}
        />
      ) : null}
      {failed && data === undefined ? (
        <UnavailableState icon="info" title="Could not reach the server" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
    </Screen>
  );
}

function ActiveProgram({ program, analysis, onChanged }: Data & { onChanged: () => Promise<unknown> }) {
  const router = useRouter();
  const [scope, setScope] = useState<ScopeTab>('all');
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
        <SectionHeader title="Weekly progression" />
        <ScopeControl analysis={analysis} value={scope} onChange={setScope} />
        <VolumeChart program={program} analysis={analysis} block={program.weeks[program.currentWeek - 1].mesocycle} scope={scope === 'main' ? 'main' : 'all'} />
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
