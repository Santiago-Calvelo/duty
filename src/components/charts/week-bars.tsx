import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { weekAxisLabel } from '@/domain/format';
import { useTheme } from '@/theme';

import { useChartWidth } from './chart-parts';

export interface WeekBarsProps {
  weeks: { index: number; plannedSets: number; deload: boolean }[];
  /** Semana resaltada. */
  current?: number;
  /** Qué miden las barras, para el lector de pantalla. */
  title?: string;
}

const HEIGHT = 104;
const MAX_VALUES = 8;

/** Sets planificados por semana, con eje desde 0. La descarga va sin relleno. Hasta ocho semanas, cada una lleva su valor. */
export function WeekBars({ weeks, current, title = 'Planned sets per week' }: WeekBarsProps) {
  const { colors, scheme } = useTheme();
  const [width, onLayout] = useChartWidth();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const max = Math.max(1, ...weeks.map((w) => w.plannedSets));
  const column = width / weeks.length;
  const gap = Math.min(8, column * 0.24);
  const withValues = weeks.length <= MAX_VALUES;
  // Los números de semana necesitan unos 20 px: con muchas semanas se rotula una de cada varias.
  const every = Math.ceil(20 / column);
  const labelled = (index: number, i: number) => i % every === 0 || index === current;
  const near = (i: number) => every > 1 && weeks[i].index !== current && weeks.some((w, j) => w.index === current && Math.abs(i - j) < every);
  const label = weeks.map((w) => `week ${w.index}${w.deload ? ', deload' : ''}${w.index === current ? ', current' : ''}: ${w.plannedSets}`).join('; ');

  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={`${title}. ${label}`}>
      <Svg width={width} height={HEIGHT} pointerEvents="none">
        <Defs>
          <LinearGradient id={`${uid}-week`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.chartPlanned} stopOpacity={0.95} />
            <Stop offset="1" stopColor={colors.chartPlanned} stopOpacity={0.55} />
          </LinearGradient>
          <LinearGradient id={`${uid}-now`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={scheme === 'surface' ? colors.primary : colors.chartPlannedActive} />
            <Stop offset="1" stopColor={scheme === 'surface' ? colors.primary : colors.chartPlannedActive} stopOpacity={0.65} />
          </LinearGradient>
        </Defs>
        {weeks.map((w, i) => {
          const isCurrent = w.index === current;
          const h = Math.max(2, ((HEIGHT - 3) * w.plannedSets) / max);
          const [left, right, top] = [column * i + gap / 2 + 0.75, column * (i + 1) - gap / 2 - 0.75, HEIGHT - 1 - h];
          const r = Math.min(6, (right - left) / 2, h);
          return (
            <Path
              key={w.index}
              d={`M${left} ${HEIGHT - 1}V${top + r}Q${left} ${top} ${left + r} ${top}H${right - r}Q${right} ${top} ${right} ${top + r}V${HEIGHT - 1}Z`}
              fill={w.deload && !isCurrent ? 'none' : `url(#${uid}-${isCurrent ? 'now' : 'week'})`}
              stroke={w.deload ? colors.borderStrong : 'none'}
              strokeWidth={1.5}
            />
          );
        })}
        <Line x1={0} x2={width} y1={HEIGHT - 0.5} y2={HEIGHT - 0.5} stroke={colors.chartGrid} />
      </Svg>
      <View style={styles.labels}>
        {weeks.map((w, i) => (
          <View key={w.index} style={styles.column}>
            {labelled(w.index, i) && !near(i) ? (
              <AppText variant="data" color={w.index === current ? 'textPrimary' : 'textMuted'} numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.label, w.index === current && styles.strong]}>
                {withValues ? weekAxisLabel(w.index) : w.index}
              </AppText>
            ) : null}
            {withValues ? (
              <AppText variant="data" color={w.index === current ? 'textPrimary' : 'textMuted'} maxFontSizeMultiplier={1.2} style={[styles.label, w.index === current && styles.strong]}>
                {w.plannedSets}
              </AppText>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  labels: { flexDirection: 'row', paddingTop: 6 },
  column: { flex: 1, alignItems: 'center', overflow: 'visible' },
  label: { fontSize: 12, lineHeight: 17, minWidth: 28, textAlign: 'center' },
  strong: { fontWeight: '700' },
});
