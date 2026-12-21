import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { weekAxisLabel } from '@/domain/format';
import type { Program } from '@/domain/types';
import { colors, fontFamily } from '@/theme';

import { buildReadout, chartAxisMax, hasActualSeries, weekA11yLabel } from './chart-model';
import { ChartColumns, ChartLegend, ChartReadout, LegendItem, useChartWidth, type ChartInset } from './chart-parts';

const INSET: ChartInset = { left: 34, right: 8 };
const TOP = 12;
const PLOT_HEIGHT = 128;
const FOOTER_HEIGHT = 30;
const TICK_STEP = 25;

export interface VolumeChartProps {
  program: Program;
}

/**
 * Progresión de volumen semanal (sets). Segmentos rectos entre puntos: no se interpola
 * ni se suaviza. Eje Y desde 0. Pulsa una semana para leer su dato.
 */
export function VolumeChart({ program }: VolumeChartProps) {
  const { weeks, currentWeek } = program;
  const [selectedIndex, setSelectedIndex] = useState(Math.max(0, weeks.findIndex((w) => w.index === currentWeek)));
  const [width, onLayout] = useChartWidth();
  const gradientId = `vol-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const max = chartAxisMax(weeks);
  const plotW = width - INSET.left - INSET.right;
  const cw = plotW / weeks.length;
  const baseline = TOP + PLOT_HEIGHT;
  const xAt = (i: number) => INSET.left + cw * (i + 0.5);
  const yAt = (v: number) => TOP + PLOT_HEIGHT * (1 - v / max);

  const planned = weeks.map((w, i) => ({ x: xAt(i), y: yAt(w.plannedSets) }));
  const line = planned.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${planned[planned.length - 1].x.toFixed(1)} ${baseline} L${planned[0].x.toFixed(1)} ${baseline} Z`;

  // Serie ejecutada: tramos continuos solo entre datos presentes (los ausentes quedan como hueco).
  const showActual = hasActualSeries(weeks);
  const actualSegments: string[] = [];
  let open = '';
  weeks.forEach((w, i) => {
    if (w.actualSets == null) {
      if (open) actualSegments.push(open);
      open = '';
      return;
    }
    open += `${open ? 'L' : 'M'}${xAt(i).toFixed(1)} ${yAt(w.actualSets).toFixed(1)} `;
  });
  if (open) actualSegments.push(open);

  const ticks = Array.from({ length: max / TICK_STEP + 1 }, (_, k) => k * TICK_STEP);
  const selectedWeek = weeks[selectedIndex];
  const totalHeight = TOP + PLOT_HEIGHT + FOOTER_HEIGHT;

  return (
    <View onLayout={onLayout}>
      <ChartReadout {...buildReadout(program, selectedWeek)} />
      <View style={{ height: totalHeight }}>
        <Svg width={width} height={totalHeight} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.primary} stopOpacity={0.32} />
              <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {ticks.map((t) => (
            <Line key={t}
                x1={INSET.left}
                x2={width - INSET.right}
                y1={yAt(t)}
                y2={yAt(t)}
                stroke={colors.chartGrid}
                strokeWidth={1}
                strokeOpacity={t === 0 ? 1 : 0.55}
              />
          ))}
          {ticks.map((t) => (
            <SvgText
              key={`l${t}`}
              x={INSET.left - 8}
              y={yAt(t) + 4}
              fontSize={12}
              fontFamily={fontFamily.monoRegular}
              fill={colors.textMuted}
              textAnchor="end"
            >
              {t}
            </SvgText>
          ))}
          <Path d={area} fill={`url(#${gradientId})`} />
          <Path d={line} stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
          {showActual
            ? actualSegments.map((d) => (
                <Path key={d} d={d} stroke={colors.textPrimary} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" fill="none" />
              ))
            : null}
          {planned.map((p, i) => (i === selectedIndex ? null : <Circle key={i} cx={p.x} cy={p.y} r={4} fill={colors.primary} />))}
          {showActual
            ? weeks.map((w, i) =>
                w.actualSets == null ? null : (
                  <Rect key={`a${i}`} x={xAt(i) - 4} y={yAt(w.actualSets) - 4} width={8} height={8} fill={colors.textPrimary} />
                ),
              )
            : null}
          <Circle cx={planned[selectedIndex].x} cy={planned[selectedIndex].y} r={7} fill={colors.surface} stroke={colors.textPrimary} strokeWidth={2.5} />
        </Svg>
        <ChartColumns
          count={weeks.length}
          height={totalHeight}
          inset={INSET}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
          accessibilityLabelFor={(i) => weekA11yLabel(weeks[i], currentWeek)}
          renderFooter={(i, selected) => (
            <View style={styles.footer}>
              <AppText variant={selected ? 'dataStrong' : 'data'} color={selected ? 'textPrimary' : 'textMuted'}>
                {weekAxisLabel(weeks[i].index)}
              </AppText>
              <View style={[styles.currentMark, weeks[i].index === currentWeek && styles.currentMarkOn]} />
            </View>
          )}
        />
      </View>
      {showActual ? (
        <ChartLegend>
          <LegendItem label="Planificado" swatch={<View style={styles.swatchPlanned} />} />
          <LegendItem label="Ejecutado" swatch={<View style={styles.swatchActual} />} />
        </ChartLegend>
      ) : null}
      <AppText variant="secondary" color="textMuted" style={styles.caption}>
        Sets planificados por semana · la marca bajo la semana indica la actual
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center', gap: 4 },
  currentMark: { width: 14, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  currentMarkOn: { backgroundColor: colors.primary },
  swatchPlanned: { width: 18, height: 3, borderRadius: 2, backgroundColor: colors.primary },
  swatchActual: { width: 18, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.textPrimary },
  caption: { marginTop: 4 },
});
