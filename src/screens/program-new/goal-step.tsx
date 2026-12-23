import { StyleSheet, View } from 'react-native';

import type { IconName } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { TextField } from '@/components/ui/text-field';
import type { Goal } from '@/domain/planner';
import type { useHevyData } from '@/screens/hevy/use-hevy-data';
import { spacing } from '@/theme';

import { toggleRoutine, type WeekPlan } from './days-panel';
import { RoutinePill } from './routine-pill';

export const GOALS: { value: Goal; label: string; help: string; icon: IconName }[] = [
  { value: 'strength', label: 'Strength', help: 'Lift more weight', icon: 'target' },
  { value: 'muscle', label: 'Muscle', help: 'Do more work over time', icon: 'volume' },
  { value: 'maintenance', label: 'Maintenance', help: 'Keep your level with fewer sets', icon: 'sync' },
];

export type Start = 'this' | 'next';
const STARTS = [
  { value: 'this', label: 'This week' },
  { value: 'next', label: 'Next week' },
] as const;

export interface GoalStepProps {
  goal: Goal;
  onGoal: (goal: Goal) => void;
  hevy: ReturnType<typeof useHevyData>;
  week: WeekPlan;
  onWeek: (week: WeekPlan) => void;
  name: string;
  placeholder: string;
  onName: (name: string) => void;
  start: Start;
  onStart: (start: Start) => void;
}

/** Paso 1: el objetivo y las rutinas. Con esto DUTY arma el programa entero. */
export function GoalStep({ goal, onGoal, hevy, week, onWeek, name, placeholder, onName, start, onStart }: GoalStepProps) {
  const { routines: loaded, hasMore, loadingMore, loadMore, failed } = hevy;
  const routines = loaded ?? [];
  const empty = failed ? 'Could not load your routines. Check your connection and open this screen again.' : !loaded ? 'Loading your routines…' : 'No routines yet. Create one in Hevy, then tap Sync now in the Hevy tab.';
  return (
    <>
      <View style={styles.group}>
        <SectionHeader title="Goal" />
        <View accessibilityRole="radiogroup" accessibilityLabel="Goal" style={styles.list}>
          {GOALS.map((g) => (
            <ListRow key={g.value} role="radio" icon={g.icon} title={g.label} lines={[g.help]} selected={g.value === goal} end={g.value === goal ? 'check' : undefined} onPress={() => onGoal(g.value)} />
          ))}
        </View>
      </View>
      <View style={styles.group}>
        <SectionHeader title="Routines" subtitle={routines.length ? 'Duty places them in the week.' : undefined} />
        {routines.length ? (
          <View style={styles.pills}>
            {routines.map((r) => (
              <RoutinePill key={r.id} label={r.title} checked={week.picked.some((p) => p.id === r.id)} onPress={() => onWeek(toggleRoutine(week, r))} />
            ))}
          </View>
        ) : (
          <AppText color="textMuted" accessibilityLiveRegion="polite">
            {empty}
          </AppText>
        )}
        {hasMore ? <Button label="Load more routines" variant="secondary" loading={loadingMore} onPress={loadMore} /> : null}
      </View>
      <View style={styles.group}>
        <SectionHeader title="Start" />
        <SegmentedControl options={STARTS} value={start} onChange={onStart} accessibilityLabel="Start" />
      </View>
      <TextField label="Name" value={name} onChangeText={onName} maxLength={80} placeholder={placeholder} />
    </>
  );
}

const styles = StyleSheet.create({ group: { gap: spacing.sm }, list: { gap: spacing.xs }, pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs } });
