import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl, type SegmentOption } from '@/components/ui/segmented-control';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/auth/auth-context';
import { createStyles, spacing, useThemePreference, type ThemePreference } from '@/theme';

const OPTIONS: readonly SegmentOption<ThemePreference>[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

/** Perfil: cuenta de Hevy conectada, apariencia (se guarda en el dispositivo) y cierre de sesión. */
export function ProfileScreen() {
  const router = useRouter();
  const { preference, setPreference } = useThemePreference();
  const { profile, signOut } = useAuth();
  const styles = useStyles();
  return (
    <Screen header={<IconButton icon="chevronLeft" accessibilityLabel="Volver" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      <AppText variant="screenTitle" accessibilityRole="header">
        Perfil
      </AppText>
      {profile ? (
        <Surface style={styles.account}>
          <Avatar username={profile.username} uri={profile.profilePicUrl} />
          <View style={styles.accountText}>
            <AppText variant="section" numberOfLines={1}>
              {profile.username}
            </AppText>
            <AppText variant="secondary" color="textMuted">
              Cuenta de Hevy
            </AppText>
          </View>
        </Surface>
      ) : null}
      <Surface style={{ gap: spacing.sm }}>
        <SectionHeader title="Apariencia" />
        <AppText variant="secondary" color="textMuted">
          Sistema sigue el modo de tu dispositivo.
        </AppText>
        <SegmentedControl options={OPTIONS} value={preference} onChange={setPreference} accessibilityLabel="Tema de la aplicación" />
      </Surface>
      <Button label="Cerrar sesión" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

const useStyles = createStyles(() => ({
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  accountText: { flex: 1, gap: 2 },
}));
