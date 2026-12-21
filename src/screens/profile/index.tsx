import { useRouter } from 'expo-router';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl, type SegmentOption } from '@/components/ui/segmented-control';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { spacing, useThemePreference, type ThemePreference } from '@/theme';

const OPTIONS: readonly SegmentOption<ThemePreference>[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

/** Perfil: por ahora solo la apariencia (sin cuenta). La elección se guarda en el dispositivo. */
export function ProfileScreen() {
  const router = useRouter();
  const { preference, setPreference } = useThemePreference();
  return (
    <Screen header={<IconButton icon="chevronLeft" accessibilityLabel="Volver" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      <AppText variant="screenTitle" accessibilityRole="header">
        Perfil
      </AppText>
      <Surface style={{ gap: spacing.sm }}>
        <SectionHeader title="Apariencia" />
        <AppText variant="secondary" color="textMuted">
          Sistema sigue el modo de tu dispositivo.
        </AppText>
        <SegmentedControl options={OPTIONS} value={preference} onChange={setPreference} accessibilityLabel="Tema de la aplicación" />
      </Surface>
    </Screen>
  );
}
