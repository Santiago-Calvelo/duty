import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { RoutineSummary } from '@/api/hevy';
import { useAuth } from '@/auth/auth-context';
import { RestoreRoutines } from '@/components/hevy/restore-routines';
import { SyncButton } from '@/components/hevy/sync-button';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { createStyles, spacing, useTheme } from '@/theme';

import { useHevyData } from './use-hevy-data';

function RoutineRow({ routine }: { routine: RoutineSummary }) {
  const styles = useStyles();
  const router = useRouter();
  const { colors } = useTheme();
  const meta = `${routine.exerciseCount} exercises`;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${routine.title}. ${meta}`}
      accessibilityHint="Opens the routine"
      onPress={() => router.push({ pathname: '/routines/[routineId]', params: { routineId: routine.id } })}
      style={({ pressed }) => pressed && { opacity: 0.85 }}
    >
      <Surface tone="inset" style={styles.row}>
        <Icon name="dumbbell" size={20} color={colors.highlight} />
        <View style={styles.texts}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {routine.title}
          </AppText>
          <AppText variant="secondary" color="textMuted">
            {meta}
          </AppText>
        </View>
        <Icon name="chevronRight" size={20} color={colors.textPrimary} />
      </Surface>
    </Pressable>
  );
}

/** Hevy: cuenta conectada, sincronización manual, restaurar las rutinas originales y las rutinas en solo lectura. */
export function HevyScreen() {
  const { profile } = useAuth();
  const styles = useStyles();
  const { routines, total, hasMore, loadingMore, failed, loadMore, reload } = useHevyData();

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
        <SyncButton onSynced={reload} />
      </Surface>

      <RestoreRoutines onRestored={reload} />

      {failed ? (
        <UnavailableState icon="info" title="Could not reach the server" message="Check your connection. Duty will try again when you come back to this tab." />
      ) : routines?.length ? (
        <View style={styles.list}>
          <SectionHeader title="Routines" subtitle={`${total} in your Hevy account`} />
          {routines.map((r) => (
            <RoutineRow key={r.id} routine={r} />
          ))}
          {hasMore ? <Button label="Load more" variant="secondary" loading={loadingMore} onPress={loadMore} /> : null}
        </View>
      ) : routines ? (
        <UnavailableState icon="dumbbell" title="No routines yet" message="Create routines in Hevy, then tap Sync now." />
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
