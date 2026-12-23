import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { getAnalysis, getProgram, getPrograms, type Analysis, type ProgramDetail } from '@/api/programs';
import { WeekBars } from '@/components/charts/week-bars';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatShortDate } from '@/domain/format';
import { pickActive, programContext, programToday } from '@/domain/program';
import { useApiData } from '@/hooks/use-api-data';
import { createStyles, spacing, useTheme } from '@/theme';

import { Recap } from './recap';

interface Data {
  program: ProgramDetail;
  analysis: Analysis;
}

async function loadActive(): Promise<Data | null> {
  const active = pickActive(await getPrograms(), new Date());
  if (!active) return null;
  const [program, analysis] = await Promise.all([getProgram(active.id), getAnalysis(active.id)]);
  return { program, analysis };
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Lo que se logró en el programa. Solo cuenta avances: nada se compara contra lo planificado. */
export function AnalysisScreen() {
  const router = useRouter();
  const { data, failed, reload } = useApiData(loadActive);

  return (
    <Screen>
      <View>
        <AppText variant="screenTitle" accessibilityRole="header">
          Analysis
        </AppText>
        {data ? (
          <AppText color="textMuted">{`${data.program.name} · ${programContext(data.program, new Date(), formatShortDate)}`}</AppText>
        ) : null}
      </View>
      {data === undefined && !failed ? (
        <AppText color="textMuted" accessibilityLiveRegion="polite">
          Reading your workouts…
        </AppText>
      ) : null}
      {data === null ? (
        <UnavailableState icon="analytics" title="No program yet" message="Create a plan and your progress shows up here." action={<Button label="New plan" onPress={() => router.push('/programs/new')} />} />
      ) : null}
      {failed && data === undefined ? (
        <UnavailableState icon="info" title="Could not reach the server" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
      {data ? <Progress key={data.program.id} {...data} onRetry={reload} /> : null}
    </Screen>
  );
}

function Progress({ program, analysis, onRetry }: Data & { onRetry: () => Promise<unknown> }) {
  const router = useRouter();
  const styles = useStyles();
  const { colors } = useTheme();
  const [recap, setRecap] = useState(false);
  const { workouts, sets, kg, weekSets, records, lifts, stale } = analysis;
  const week = programToday(program.startDate, new Date()).week;
  const finished = week > program.weeks.length;

  const staleNote = stale ? (
    <View style={styles.stale}>
      <AppText variant="secondary" color="textMuted" accessibilityLiveRegion="polite">
        Hevy did not answer, so this may be missing your latest workouts.
      </AppText>
      <Button label="Try again" variant="secondary" onPress={onRetry} />
    </View>
  ) : null;

  if (!workouts)
    return (
      <>
        {staleNote}
        <UnavailableState
          icon="analytics"
          title="No workouts yet"
          message="In Hevy, start your workout from a routine of this program. Blank workouts don’t count."
          action={<Button label="View program" variant="secondary" onPress={() => router.push({ pathname: '/programs/[programId]', params: { programId: program.id } })} />}
        />
      </>
    );

  const thisWeek = records.filter((r) => r.week === week);
  const headline = thisWeek.length ? `${count(thisWeek.length, 'new record')} this week` : records.length ? `${count(records.length, 'record')} so far` : `${count(workouts, 'workout')} done`;
  const best = lifts.filter((l) => l.pct).sort((a, b) => b.pct! - a.pct!)[0];

  return (
    <>
      {staleNote}
      {finished ? <Button label="See your recap" onPress={() => setRecap(true)} /> : null}

      <Surface style={styles.headline} accessible>
        <Icon name="trophy" size={28} color={colors.warning} />
        <View style={styles.flex}>
          <AppText variant="section">{headline}</AppText>
          <AppText variant="secondary" color="textMuted">
            {best ? `${best.title} is up ${best.pct}% since you started.` : 'Every workout counts.'}
          </AppText>
        </View>
      </Surface>

      <Surface style={styles.stats}>
        {(
          [
            [workouts, workouts === 1 ? 'workout' : 'workouts'],
            [sets, sets === 1 ? 'set' : 'sets'],
            [kg, 'kg lifted'],
          ] as const
        ).map(([value, label]) => (
          <View key={label} accessible accessibilityLabel={`${value} ${label}`}>
            <AppText variant="metricSmall">{value.toLocaleString('en-US')}</AppText>
            <AppText variant="secondary" color="textMuted">
              {label}
            </AppText>
          </View>
        ))}
      </Surface>

      <Surface style={styles.block}>
        <SectionHeader title="Sets per week" />
        <WeekBars title="Sets done per week" current={Math.min(week, weekSets.length)} weeks={weekSets.map((done, i) => ({ index: i + 1, plannedSets: done, deload: program.weeks[i].deload }))} />
      </Surface>

      {lifts.length ? (
        <Surface style={styles.block}>
          <SectionHeader title="Main lifts" subtitle="Estimated one-rep max" />
          {lifts.map((l) => {
            const record = thisWeek.some((r) => r.exerciseId === l.exerciseId);
            return (
              <View key={l.exerciseId} style={styles.lift} accessible>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{l.title}</AppText>
                  <AppText variant="data" color={l.pct ? 'success' : 'textMuted'}>
                    {`${l.kg} kg${l.pct ? ` · +${l.pct}%` : ''}`}
                  </AppText>
                </View>
                {record ? (
                  <View style={styles.badge}>
                    <Icon name="trophy" size={18} color={colors.warning} />
                    <AppText variant="secondaryStrong" color="warning">
                      Record
                    </AppText>
                  </View>
                ) : null}
              </View>
            );
          })}
        </Surface>
      ) : null}

      {finished ? null : <Button label="Recap so far" variant="secondary" onPress={() => setRecap(true)} />}
      {recap ? <Recap analysis={analysis} subtitle={program.name} onClose={() => setRecap(false)} /> : null}
    </>
  );
}

const useStyles = createStyles((t) => ({
  flex: { flex: 1 },
  stale: { gap: spacing.xs },
  headline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
  block: { gap: spacing.sm },
  lift: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderColor: t.colors.border },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
}));
