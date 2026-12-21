import { StyleSheet, View } from 'react-native';

import { DutyLogo } from '@/components/brand/duty-logo';
import { UnderwaterLight } from '@/components/brand/underwater-light';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

export type AppHeaderProps =
  | { variant: 'brand' }
  | { variant: 'detail'; title: string; subtitle?: string; onBack: () => void };

/**
 * `brand`: logotipo horizontal (pantallas raíz).
 * `detail`: botón atrás, título y contexto del ciclo (pantallas de detalle apiladas).
 */
export function AppHeader(props: AppHeaderProps) {
  if (props.variant === 'brand') {
    return (
      <View style={styles.brand} accessibilityRole="header">
        <DutyLogo layout="horizontal" width={150} />
      </View>
    );
  }
  return (
    <View style={styles.detail}>
      <View style={styles.light} pointerEvents="none">
        <UnderwaterLight />
      </View>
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
  brand: { minHeight: 48, justifyContent: 'center', paddingVertical: spacing.xs },
  detail: { gap: spacing.md, paddingBottom: spacing.xxs },
  light: { position: 'absolute', top: -120, left: -spacing.md, right: -spacing.md, height: 260, opacity: 0.9 },
  titles: { gap: spacing.xxs, backgroundColor: 'transparent' },
});
