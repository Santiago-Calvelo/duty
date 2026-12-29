import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { getAnalysis, getProgram, getPrograms, type Analysis } from '@/api/programs';
import { count, signedPct, smoothPath } from '@/components/charts/chart-model';
import { ScopeControl, type ScopeTab } from '@/components/charts/scope-control';
import { VolumeChart } from '@/components/charts/volume-chart';
import { SyncButton } from '@/components/hevy/sync-button';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Sheet } from '@/components/ui/sheet';
import { Surface } from '@/components/ui/surface';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { pickActive, toProgram, weekRange } from '@/domain/program';
import { liftChange, mesocycleRecap, type LiftChange } from '@/domain/progress';
import type { Program } from '@/domain/types';
import { weightUnit } from '@/domain/units';
import { useApiData } from '@/hooks/use-api-data';
import { borderWidth, createStyles, minTouchTarget, spacing, useTheme } from '@/theme';

import { Recap } from './recap';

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

/** Lo planificado y lo hecho, un mesociclo a la vez. */
export function AnalysisScreen() {
  const router = useRouter();
  const { data, failed, reload } = useApiData(loadActive);

  return (
    <Screen>
      <View>
        <AppText variant="screenTitle" accessibilityRole="header">
          Analysis
        </AppText>
        {data ? <AppText color="textMuted">{data.program.name}</AppText> : null}
      </View>
      {data === undefined && !failed ? (
        <AppText color="textMuted" accessibilityLiveRegion="polite">
          Loading…
        </AppText>
      ) : null}
      {data === null ? (
        <UnavailableState icon="analytics" title="No program yet" message="Create a plan and your progress shows up here." action={<Button label="New plan" onPress={() => router.push('/programs/new')} />} />
      ) : null}
      {failed && data === undefined ? (
        <UnavailableState icon="info" title="Could not reach the server" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
      {data ? <SyncButton onSynced={reload} /> : null}
      {data ? <Progress key={data.program.id} {...data} /> : null}
    </Screen>
  );
}

function Progress({ program, analysis }: Data) {
  const router = useRouter();
  const styles = useStyles();
  const { exercises } = analysis;
  const [block, setBlock] = useState(program.weeks[program.currentWeek - 1].mesocycle);
  const [tab, setTab] = useState<ScopeTab>('all');
  const [exerciseId, setExerciseId] = useState((exercises.find((e) => e.main) ?? exercises[0])?.exerciseId);
  const [open, setOpen] = useState<'recap' | 'exercises' | null>(null);

  if (!analysis.weekWorkouts.some((n) => n > 0))
    return (
      <UnavailableState
        icon="analytics"
        title="No workouts yet"
        message="In Hevy, start your workout from a routine of this program. Blank workouts don’t count. Then tap Sync now."
        action={<Button label="View program" variant="secondary" onPress={() => router.push({ pathname: '/programs/[programId]', params: { programId: program.id } })} />}
      />
    );

  const weeks = program.weeks.filter((w) => w.mesocycle === block);
  const { name } = program.mesocycles[block];
  const running = weeks.some((w) => w.status === 'in-progress');
  const state = running ? `now in week ${program.currentWeek}` : weeks[0].status === 'planned' ? 'planned' : 'finished';
  // El plan puede cambiar mientras la pantalla está abierta.
  const index = Math.max(0, exercises.findIndex((e) => e.exerciseId === exerciseId));
  const exercise = exercises[index];
  const step = (by: number) => () => setExerciseId(exercises[(index + by + exercises.length) % exercises.length].exerciseId);
  const openExercise = (id: string) => {
    setExerciseId(id);
    setTab('exercise');
    setOpen(null);
  };
  const recap = mesocycleRecap(program, analysis, block);
  const lifts = exercises.filter((e) => e.main).flatMap((e) => liftChange(e, weeks) ?? []);

  return (
    <>
      <View style={styles.stepper}>
        <IconButton icon="chevronLeft" accessibilityLabel="Previous mesocycle" disabled={block === 0} onPress={() => setBlock(block - 1)} />
        <View style={styles.middle} accessible accessibilityLiveRegion="polite">
          <AppText variant="section" style={styles.center}>
            {name}
          </AppText>
          <AppText variant="secondary" color="textMuted" style={styles.center}>
            {`${weekRange(weeks[0].index, weeks.length)}, ${state}`}
          </AppText>
        </View>
        <IconButton icon="chevronRight" accessibilityLabel="Next mesocycle" disabled={block === program.mesocycles.length - 1} onPress={() => setBlock(block + 1)} />
      </View>

      <Surface style={styles.block}>
        <ScopeControl analysis={analysis} value={tab} onChange={setTab} byExercise />
        {tab === 'exercise' ? (
          <View style={styles.stepper}>
            <IconButton icon="chevronLeft" accessibilityLabel="Previous exercise" onPress={step(-1)} />
            <Pressable accessibilityRole="button" accessibilityLabel={`${exercise.title}. Choose another exercise`} onPress={() => setOpen('exercises')} style={({ pressed }) => [styles.middle, pressed && styles.pressed]}>
              <AppText variant="bodyStrong" style={[styles.center, styles.link]}>
                {exercise.title}
              </AppText>
            </Pressable>
            <IconButton icon="chevronRight" accessibilityLabel="Next exercise" onPress={step(1)} />
          </View>
        ) : null}
        <VolumeChart program={program} analysis={analysis} block={block} scope={tab === 'exercise' ? { exerciseId: exercise.exerciseId } : tab} />
      </Surface>

      {recap ? (
        <ListRow
          title={`${name} recap`}
          lines={[`${recap.workouts.done} of ${count(recap.workouts.planned, 'workout')}, ${count(recap.recordCount, 'record')}`, recap.through < weeks[weeks.length - 1].index ? `Through week ${recap.through}` : null]}
          end="chevronRight"
          onPress={() => setOpen('recap')}
        />
      ) : weeks[0].status !== 'planned' ? (
        <ListRow title={`${name} recap`} lines={['Ready after the first finished and synced week.']} />
      ) : null}

      {tab !== 'exercise' && lifts.length ? (
        <Surface>
          <SectionHeader title="Main lifts" subtitle="Estimated one-rep max, deload aside" />
          <View style={styles.lifts}>
            {lifts.map((l) => (
              <LiftRow key={l.exerciseId} lift={l} onPress={() => openExercise(l.exerciseId)} />
            ))}
          </View>
        </Surface>
      ) : null}

      {open === 'recap' && recap ? <Recap program={program} block={block} recap={recap} onClose={() => setOpen(null)} /> : null}
      {open === 'exercises' ? (
        <Sheet onClose={() => setOpen(null)}>
          {[true, false].map((main) => {
            const group = exercises.filter((e) => e.main === main);
            return group.length ? (
              <View key={String(main)} accessibilityRole="radiogroup" accessibilityLabel={main ? 'Main lifts' : 'Accessories'}>
                <View style={styles.group}>
                  <SectionHeader title={main ? 'Main lifts' : 'Accessories'} />
                </View>
                {group.map((e) => {
                  const selected = e.exerciseId === exercise.exerciseId;
                  return <ListRow key={e.exerciseId} appearance="plain" role="radio" title={e.title} selected={selected} end={selected ? 'check' : undefined} onPress={() => openExercise(e.exerciseId)} />;
                })}
              </View>
            ) : null;
          })}
        </Sheet>
      ) : null}
    </>
  );
}

function LiftRow({ lift, onPress }: { lift: LiftChange; onPress: () => void }) {
  const styles = useStyles();
  const compared = lift.points.length > 1;
  const kg = compared ? `${lift.from} to ${lift.to}\u00A0${weightUnit()}` : `${lift.to} ${weightUnit()}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[lift.title, kg, compared ? signedPct(lift.pct) : null].filter(Boolean).join('. ')}
      accessibilityHint="Shows this exercise in the chart"
      onPress={onPress}
      style={({ pressed }) => [styles.lift, pressed && styles.pressed]}
    >
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{lift.title}</AppText>
        <AppText variant="data" color="textMuted">
          {kg}
        </AppText>
      </View>
      {compared ? <Sparkline points={lift.points} /> : null}
      {compared ? (
        <AppText variant="data" color={lift.pct > 0 ? 'success' : 'textMuted'} style={styles.pct}>
          {signedPct(lift.pct)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

function Sparkline({ points }: { points: LiftChange['points'] }) {
  const { colors } = useTheme();
  const values = points.map((p) => p.kg);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const at = values.map((v, i) => ({ x: 4 + (i * 56) / (values.length - 1), y: 24 - (high > low ? (v - low) / (high - low) : 0.5) * 18 }));
  const end = at[at.length - 1];
  return (
    <Svg width={66} height={30} aria-hidden>
      <Path d={smoothPath(at)} fill="none" stroke={colors.textPrimary} strokeWidth={2} />
      <Circle cx={end.x} cy={end.y} r={3.5} fill={colors.textPrimary} />
    </Svg>
  );
}

const useStyles = createStyles((t) => ({
  flex: { flex: 1 },
  block: { gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  middle: { flex: 1, minHeight: minTouchTarget, justifyContent: 'center' },
  center: { textAlign: 'center' },
  link: { textDecorationLine: 'underline' },
  group: { paddingVertical: spacing.xs },
  lifts: { paddingTop: spacing.sm },
  lift: { minHeight: minTouchTarget + spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
  pct: { minWidth: 44, textAlign: 'right' },
  pressed: { opacity: 0.8 },
}));
