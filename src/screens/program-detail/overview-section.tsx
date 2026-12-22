import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { deleteProgram, getWeekReview, publishWeek, type WeekExercise } from '@/api/programs';
import { MesocycleChart } from '@/components/charts/mesocycle-chart';
import { Icon } from '@/components/icons/icon';
import { AdjustExercise } from '@/components/program/adjust-exercise';
import { HevyWeekCard } from '@/components/program/hevy-week-card';
import { SessionCard } from '@/components/program/session-card';
import { WeekChanges } from '@/components/program/week-changes';
import { AppText } from '@/components/ui/app-text';
import { BarList } from '@/components/ui/bar-list';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { MetricCard } from '@/components/ui/metric-card';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { Surface } from '@/components/ui/surface';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatKg, formatMuscle, formatRir, weekShortLabel } from '@/domain/format';
import { sessionsForWeek, totalPlannedSets } from '@/domain/metrics';
import { currentMesocycle } from '@/domain/program';
import type { Program } from '@/domain/types';
import { useApiData } from '@/hooks/use-api-data';
import { spacing, useTheme } from '@/theme';

export interface OverviewSectionProps {
  program: Program;
  onChanged: () => Promise<unknown>;
  onDeleted: () => void;
  onSeeWeeks: () => void;
}

/** La semana actual: qué cambia y el envío a Hevy. El resto del programa se abre aparte. */
export function OverviewSection({ program, onChanged, onDeleted, onSeeWeeks }: OverviewSectionProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const finished = program.phase === 'finished';
  const [details, setDetails] = useState(finished);
  const [adjusting, setAdjusting] = useState<WeekExercise | null>(null);
  const { data: review, failed, reload } = useApiData(useCallback(() => getWeekReview(program.id, program.currentWeek), [program.id, program.currentWeek]));
  const week = program.weeks[program.currentWeek - 1];
  const inHevy = program.routines.some((r) => r.published);

  // Restaurar reemplaza lo que haya en Hevy, también lo que el usuario cambió allí: el aviso lo dice.
  const restore = async () => {
    const results = await publishWeek(program.id, 0, program.routines.map((r) => r.id)).catch(() => null);
    const unsent = results?.filter((r) => r.status !== 'synced').map((r) => r.title);
    setError(!results ? 'Could not reach the server. Try again.' : unsent?.length ? `Could not restore: ${unsent.join(', ')}. Try again in 5 minutes.` : null);
    await onChanged();
  };
  const remove = () => deleteProgram(program.id).then(onDeleted, () => setError('Could not delete the program. Try again.'));

  return (
    <View style={styles.stack}>
      {finished ? null : review ? (
        <WeekChanges review={review} details={[`Week ${week.index}`, week.deload ? 'Deload' : null, formatRir(week.rir)].filter(Boolean).join(' · ')} onSelect={setAdjusting} />
      ) : failed ? (
        <UnavailableState icon="info" title="Could not load this week" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
      <HevyWeekCard program={program} onChanged={onChanged} />
      {finished ? null : (
        <>
          <Button label="See all weeks" variant="secondary" onPress={onSeeWeeks} />
          <Button label={details ? 'Hide program details' : 'Program details'} variant="secondary" onPress={() => setDetails(!details)} />
        </>
      )}
      {adjusting && review ? (
        <AdjustExercise
          programId={program.id}
          week={review.week}
          stepKg={review.stepKg}
          exercise={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={() => Promise.all([reload(), onChanged()])}
          onEditWeeks={() => {
            setAdjusting(null);
            router.push({ pathname: '/programs/[programId]/exercise', params: { programId: program.id, routineId: adjusting.routineId, position: adjusting.position } });
          }}
        />
      ) : null}
      {details ? <ProgramDetails program={program} inHevy={inHevy} error={error} onRestore={restore} onRemove={remove} /> : null}
    </View>
  );
}

interface ProgramDetailsProps {
  program: Program;
  inHevy: boolean;
  error: string | null;
  onRestore: () => Promise<unknown>;
  onRemove: () => Promise<unknown>;
}

function ProgramDetails({ program, inHevy, error, onRestore, onRemove }: ProgramDetailsProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const block = currentMesocycle(program);
  const currentSessions = sessionsForWeek(program, program.currentWeek);
  return (
    <>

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
        <MesocycleChart program={block} />
      </Surface>

      {block.weeks.some((w) => w.tonnageKg > 0) ? (
        <Surface style={styles.card}>
          <SectionHeader title="Weekly load" subtitle="Weight × reps of the work sets. A rep range counts as its midpoint." />
          <BarList
            items={block.weeks.map((w) => ({ key: String(w.index), label: `Week ${w.index}${w.deload ? ' · Deload' : ''}`, value: w.tonnageKg, text: formatKg(w.tonnageKg), highlighted: w.index === program.currentWeek }))}
          />
        </Surface>
      ) : null}

      <Surface style={styles.card}>
        <SectionHeader title="Sets per muscle" subtitle={`Week ${program.currentWeek} · main muscle of each exercise`} />
        <BarList items={program.weeks[program.currentWeek - 1].muscles.map((m) => ({ key: m.muscle, label: formatMuscle(m.muscle), value: m.sets }))} />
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
          onConfirm={onRestore}
        />
      ) : null}
      <ConfirmButton
        label="Delete program"
        message={`The plan is deleted and cannot be recovered.${inHevy ? ' Your routines in Hevy keep the last week you sent: restore the originals first if you want them back.' : ''}`}
        confirmLabel="Delete program"
        onConfirm={onRemove}
      />
    </>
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
