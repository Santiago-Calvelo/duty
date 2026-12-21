import { StyleSheet, View } from 'react-native';

import { DutyLogo } from '@/components/brand/duty-logo';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

export type AppHeaderProps =
  | { variant: 'brand'; onProfile?: () => void }
  | { variant: 'detail'; title: string; subtitle?: string; onBack: () => void };

/**
 * `brand`: logotipo horizontal y, si hay `onProfile`, acceso al perfil (Inicio).
 * `detail`: botón atrás, título y contexto del ciclo (pantallas de detalle apiladas).
 */
export function AppHeader(props: AppHeaderProps) {
  if (props.variant === 'brand') {
    return (
      <View style={styles.brand} accessibilityRole="header">
        <DutyLogo layout="horizontal" width={150} />
        {props.onProfile ? <IconButton icon="profile" accessibilityLabel="Perfil" onPress={props.onProfile} /> : null}
      </View>
    );
  }
  return (
    <View style={styles.detail}>
      <IconButton icon="chevronLeft" accessibilityLabel="Volver" onPress={props.onBack} />
      <View style={styles.titles}>
        <AppText variant="screenTitle" accessibilityRole="header">
          {props.title}
        </AppText>
        {props.subtitle ? (
          <AppText variant="body" color="textMuted">
            {props.subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.xs },
  detail: { gap: spacing.md, paddingBottom: spacing.xxs },
  titles: { gap: spacing.xxs, backgroundColor: 'transparent' },
});
