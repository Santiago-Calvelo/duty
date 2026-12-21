import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { weekAxisLabel } from '@/domain/format';
import type { Program } from '@/domain/types';
import { createStyles, useTheme } from '@/theme';

import { buildReadout, chartAxisMax, hasActualSeries, weekA11yLabel } from './chart-model';
import { ChartColumns, ChartLegend, ChartReadout, LegendItem, useChartWidth, type ChartInset } from './chart-parts';

const INSET: ChartInset = { left: 8, right: 8 };
const TOP = 8;
const PLOT_HEIGHT = 112;
const FOOTER_HEIGHT = 56;
const BAR_RATIO = 0.62;

export interface MesocycleChartProps {
  program: Program;
}

/**
 * Progresión del mesociclo: barras de volumen semanal (sets) con eje desde 0.
 * El valor se rotula bajo cada barra. Planificado = barra completa; ejecutado = barra interior clara.
 */
export function MesocycleChart({ program }: MesocycleChartProps) {
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const { weeks, currentWeek } = program;
  const [selectedIndex, setSelectedIndex] = useState(Math.max(0, weeks.findIndex((w) => w.index === currentWeek)));
  const [width, onLayout] = useChartWidth();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const idIdle = `bar-idle-${uid}`;
  const idSel = `bar-sel-${uid}`;

  const max = chartAxisMax(weeks);
  const cw = (width - INSET.left - INSET.right) / weeks.length;
  const barW = cw * BAR_RATIO;
  const baseline = TOP + PLOT_HEIGHT;
  const heightOf = (v: number) => (PLOT_HEIGHT * v) / max;
  const showActual = hasActualSeries(weeks);
  const totalHeight = TOP + PLOT_HEIGHT + FOOTER_HEIGHT;

  return (
    <View onLayout={onLayout}>
      <ChartReadout {...buildReadout(program, weeks[selectedIndex])} />
      <View style={{ height: totalHeight }}>
        <Svg width={width} height={totalHeight} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={idIdle} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.chartPlanned} stopOpacity={0.85} />
              <Stop offset="1" stopColor={colors.chartPlanned} stopOpacity={0.3} />
            </LinearGradient>
            <LinearGradient id={idSel} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.chartPlannedActive} stopOpacity={1} />
              <Stop offset="1" stopColor={colors.chartPlannedActive} stopOpacity={scheme === 'surface' ? 0.7 : 0.45} />
            </LinearGradient>
          </Defs>
          {weeks.map((w, i) => {
            const x = INSET.left + cw * i + (cw - barW) / 2;
            const h = Math.max(2, heightOf(w.plannedSets));
            const selected = i === selectedIndex;
            return (
              <Rect
                key={w.index}
                x={x}
                y={baseline - h}
                width={barW}
                height={h}
                rx={6}
                ry={6}
                fill={`url(#${selected ? idSel : idIdle})`}
              />
            );
          })}
          {showActual
            ? weeks.map((w, i) => {
                if (w.actualSets == null) return null;
                const aw = barW * 0.45;
                const h = Math.max(2, heightOf(w.actualSets));
                return (
                  <Rect
                    key={`a${w.index}`}
                    x={INSET.left + cw * i + (cw - aw) / 2}
                    y={baseline - h}
                    width={aw}
                    height={h}
                    rx={4}
                    fill={colors.textPrimary}
                  />
                );
              })
            : null}
          <Line x1={INSET.left} x2={width - INSET.right} y1={baseline} y2={baseline} stroke={colors.chartGrid} strokeWidth={1} />
        </Svg>
        <ChartColumns
          count={weeks.length}
          height={totalHeight}
          inset={INSET}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
          accessibilityLabelFor={(i) => weekA11yLabel(weeks[i], currentWeek)}
          renderFooter={(i, selected) => {
            const isCurrent = weeks[i].index === currentWeek;
            return (
              <View style={styles.footer}>
                <AppText variant="data" color={selected ? 'highlight' : 'textMuted'}>
                  {weekAxisLabel(weeks[i].index)}
                </AppText>
                <AppText variant="metricSmall" color={selected ? 'textPrimary' : 'textMuted'} style={styles.value}>
                  {weeks[i].plannedSets}
                </AppText>
                <View style={[styles.currentMark, isCurrent && styles.currentMarkOn]} />
              </View>
            );
          }}
        />
      </View>
      {showActual ? (
        <ChartLegend>
          <LegendItem label="Planificado" swatch={<View style={styles.swatchPlanned} />} />
          <LegendItem label="Ejecutado" swatch={<View style={styles.swatchActual} />} />
        </ChartLegend>
      ) : null}
      <AppText variant="secondary" color="textMuted" style={styles.caption}>
        Sets planificados · marca = semana actual
      </AppText>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  footer: { alignItems: 'center', gap: 2 },
  value: { fontSize: 18, lineHeight: 22 },
  currentMark: { width: 14, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  currentMarkOn: { backgroundColor: t.colors.primary },
  swatchPlanned: { width: 14, height: 14, borderRadius: 3, backgroundColor: t.colors.chartPlanned },
  swatchActual: { width: 8, height: 14, borderRadius: 2, backgroundColor: t.colors.textPrimary },
  caption: { marginTop: 4, textAlign: 'center' },
}));
