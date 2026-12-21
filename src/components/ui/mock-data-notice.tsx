import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/icon';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

/** Aviso permanente: los datos mostrados son de ejemplo y no provienen de Hevy ni de un servidor. */
export function MockDataNotice() {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel="Datos de ejemplo. Sin sincronización con Hevy.">
      <Icon name="info" size={16} color={colors.textMuted} />
      <AppText variant="secondary" color="textMuted" style={styles.text}>
        Datos de ejemplo · sin sincronización con Hevy
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, justifyContent: 'center', paddingTop: spacing.xs },
  text: { flexShrink: 1 },
});
