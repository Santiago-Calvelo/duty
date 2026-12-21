import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { colors, spacing } from '@/theme';

import { AppText } from './app-text';
import { Surface } from './surface';

export interface MetricDelta {
  /** Texto ya formateado, p. ej. “+16,7 %”. */
  text: string;
  direction: 'up' | 'down' | 'flat';
  /** Referencia de la comparación, p. ej. “vs S2”. */
  reference?: string;
}

export interface MetricCardProps {
  icon: IconName;
  label: string;
  value: string;
  /** Unidad explícita, siempre visible (“sets / semana”, “%1RM”). */
  unit: string;
  delta?: MetricDelta | null;
  /** `stacked`: icono arriba, valor centrado. `detailed`: icono + etiqueta en cabecera. */
  layout?: 'detailed' | 'stacked';
}

const DELTA_ICON = { up: 'arrowUp', down: 'arrowDown', flat: 'minus' } as const;

export function MetricCard({ icon, label, value, unit, delta, layout = 'detailed' }: MetricCardProps) {
  const a11y = [`${label}: ${value} ${unit}`, delta ? `${delta.text}${delta.reference ? ` ${delta.reference}` : ''}` : null]
    .filter(Boolean)
    .join(', ');

  if (layout === 'stacked') {
    return (
      <Surface style={styles.stacked} accessible accessibilityLabel={a11y}>
        <Icon name={icon} size={24} color={colors.highlight} />
        <AppText variant="metricSmall">{value}</AppText>
        <AppText variant="secondary" color="textMuted" style={styles.center}>
          {unit}
        </AppText>
      </Surface>
    );
  }

  return (
    <Surface style={styles.detailed} accessible accessibilityLabel={a11y}>
      <View style={styles.head}>
        <Icon name={icon} size={22} color={colors.highlight} />
        <AppText variant="label">{label}</AppText>
      </View>
      <AppText variant="metric">{value}</AppText>
      <View style={styles.foot}>
        <AppText variant="secondary" color="textMuted" style={styles.unit}>
          {unit}
        </AppText>
        {delta ? (
          <View style={styles.delta}>
            <Icon name={DELTA_ICON[delta.direction]} size={14} color={colors.primary} strokeWidth={2.25} />
            <AppText variant="data" color="primary">
              {delta.text}
            </AppText>
          </View>
        ) : null}
      </View>
      {delta?.reference ? (
        <AppText variant="secondary" color="textMuted">
          {delta.reference}
        </AppText>
      ) : null}
    </Surface>
  );
}

const styles = StyleSheet.create({
  detailed: { flex: 1, gap: spacing.xxs },
  stacked: { flex: 1, alignItems: 'center', gap: spacing.xxs, paddingHorizontal: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xxs },
  unit: { flexShrink: 1 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  center: { textAlign: 'center' },
});
