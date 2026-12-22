import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

export interface BarListItem {
  key: string;
  label: string;
  value: number;
  /** El valor con su unidad, si no basta el número. */
  text?: string;
  highlighted?: boolean;
}

/** Barras horizontales con nombre y valor, a escala del mayor. */
export function BarList({ items }: { items: BarListItem[] }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <View style={styles.list}>
      {items.map(({ key, label, value, text = String(value), highlighted }) => (
        <View key={key} accessible accessibilityLabel={`${label}: ${text}`} style={styles.item}>
          <View style={styles.text}>
            <AppText variant="body" color={highlighted ? 'highlight' : 'textPrimary'} style={styles.label}>
              {label}
            </AppText>
            <AppText variant="dataStrong">{text}</AppText>
          </View>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View style={[styles.bar, { width: `${(value / max) * 100}%`, backgroundColor: colors.primary }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  item: { gap: spacing.xxs },
  text: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { flexShrink: 1 },
  track: { height: 6, borderRadius: radius.sm, overflow: 'hidden' },
  bar: { height: 6, borderRadius: radius.sm },
});
