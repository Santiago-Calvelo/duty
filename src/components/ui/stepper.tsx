import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

export interface StepperProps {
  /** Nombre visible del dato. */
  label: string;
  hint?: string;
  value: string;
  /** Sin función, ese lado está en su límite. */
  onDecrease?: () => void;
  onIncrease?: () => void;
}

/** Un dato que se ajusta con dos botones, sin teclado. */
export function Stepper({ label, hint, value, onDecrease, onIncrease }: StepperProps) {
  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <AppText variant="bodyStrong">{label}</AppText>
        {hint ? (
          <AppText variant="secondary" color="textMuted">
            {hint}
          </AppText>
        ) : null}
      </View>
      <IconButton icon="minus" accessibilityLabel={`Less, ${label}`} disabled={!onDecrease} onPress={onDecrease} />
      <AppText variant="bodyStrong" accessibilityLabel={`${label}: ${value}`} accessibilityLiveRegion="polite" style={styles.value}>
        {value}
      </AppText>
      <IconButton icon="plus" accessibilityLabel={`More, ${label}`} disabled={!onIncrease} onPress={onIncrease} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  texts: { flex: 1, gap: 2 },
  value: { minWidth: 72, textAlign: 'center' },
});
