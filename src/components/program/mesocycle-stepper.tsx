import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { minTouchTarget, spacing } from '@/theme';

export interface MesocycleStepperProps {
  names: string[];
  value: number;
  detail: string;
  onChange: (block: number) => void;
}

/** Pasa de un mesociclo a otro. */
export function MesocycleStepper({ names, value, detail, onChange }: MesocycleStepperProps) {
  return (
    <View style={styles.row}>
      <IconButton icon="chevronLeft" accessibilityLabel="Previous mesocycle" disabled={value === 0} onPress={() => onChange(value - 1)} />
      <View style={styles.middle} accessible accessibilityLiveRegion="polite">
        <AppText variant="section" style={styles.center}>
          {names[value]}
        </AppText>
        <AppText variant="secondary" color="textMuted" style={styles.center}>
          {detail}
        </AppText>
      </View>
      <IconButton icon="chevronRight" accessibilityLabel="Next mesocycle" disabled={value === names.length - 1} onPress={() => onChange(value + 1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  middle: { flex: 1, minHeight: minTouchTarget, justifyContent: 'center' },
  center: { textAlign: 'center' },
});
