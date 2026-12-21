import { View } from 'react-native';

import type { SyncState, WorkoutSummary } from '@/api/hevy';
import { useAuth } from '@/auth/auth-context';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatDuration, formatShortDate } from '@/domain/format';
import { createStyles, spacing, useTheme } from '@/theme';

import { useHevyData } from './use-hevy-data';

function syncLine(sync: SyncState | null): string {
  if (!sync || sync.status === 'never') return 'Not synced yet';
  if (sync.status === 'running') return 'Syncing… the first time can take a minute';
  if (sync.status === 'error') return sync.error === 'rate_limited' ? 'Hevy is limiting requests. Try again in a few minutes.' : 'The last sync failed. Try again.';
  const when = sync.finishedAt ? `${formatShortDate(sync.finishedAt)}` : '';
  return `Last synced ${when}`.trim();
}

function WorkoutRow({ workout }: { workout: WorkoutSummary }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const meta = [formatShortDate(workout.startedAt), formatDuration(workout.startedAt, workout.endedAt), `${workout.exerciseCount} exercises`].filter(Boolean).join(' · ');
  return (
    <Surface tone="inset" style={styles.row} accessible accessibilityLabel={`${workout.title}. ${meta}`}>
      <Icon name="dumbbell" size={20} color={colors.highlight} />
      <View style={styles.texts}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {workout.title}
        </AppText>
        <AppText variant="secondary" color="textMuted">
          {meta}
        </AppText>
      </View>
    </Surface>
  );
}

/** Hevy: cuenta conectada, estado de la sincronización y los entrenamientos importados. */
export function HevyScreen() {
  const { profile } = useAuth();
  const styles = useStyles();
  const { sync, workouts, total, hasMore, loadingMore, failed, syncNow, loadMore } = useHevyData();
  const running = sync?.status === 'running';

  return (
    <Screen>
      <AppText variant="screenTitle" accessibilityRole="header">
        Hevy
      </AppText>

      <Surface style={styles.account}>
        {profile ? (
          <View style={styles.identity}>
            <Avatar username={profile.username} uri={profile.profilePicUrl} size={48} />
            <View style={styles.texts}>
              <AppText variant="section" numberOfLines={1}>
                {profile.username}
              </AppText>
              <AppText variant="secondary" color="textMuted">
                Connected
              </AppText>
            </View>
          </View>
        ) : null}
        <AppText variant="secondary" color={sync?.status === 'error' ? 'error' : 'textMuted'} accessibilityLiveRegion="polite">
          {syncLine(sync)}
        </AppText>
        {sync?.windowMonths ? (
          <AppText variant="secondary" color="textMuted">
            {`Free Hevy accounts show the last ${sync.windowMonths} months, so that is what Duty imports.`}
          </AppText>
        ) : null}
        <Button label="Sync now" icon="link" variant="secondary" loading={running} onPress={syncNow} />
      </Surface>

      {failed ? (
        <UnavailableState icon="info" title="Could not reach the server" message="Check your connection and try again." action={<Button label="Retry" variant="secondary" onPress={syncNow} />} />
      ) : workouts.length === 0 && !running && sync && sync.status !== 'never' ? (
        <UnavailableState icon="dumbbell" title="No workouts yet" message="Workouts you log in Hevy appear here after a sync." />
      ) : workouts.length > 0 ? (
        <View style={styles.list}>
          <SectionHeader title="Recent workouts" subtitle={`${total} imported`} />
          {workouts.map((w) => (
            <WorkoutRow key={w.id} workout={w} />
          ))}
          {hasMore ? <Button label="Load more" variant="secondary" loading={loadingMore} onPress={loadMore} /> : null}
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = createStyles(() => ({
  account: { gap: spacing.sm },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, gap: 2 },
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
