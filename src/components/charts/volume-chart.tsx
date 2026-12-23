import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { weekAxisLabel } from '@/domain/format';
import type { Program } from '@/domain/types';
import { createStyles, fontFamily, useTheme } from '@/theme';

import { axisLabel, buildReadout, chartAxis, hasActualSeries, metricValue, weekA11yLabel, weekKind, type Metric } from './chart-model';
import { ChartColumns, ChartLegend, ChartReadout, LegendItem, useChartWidth, type ChartInset } from './chart-parts';

const INSET: ChartInset = { left: 34, right: 8 };
const TOP = 12;
const PLOT_HEIGHT = 112;
const FOOTER_HEIGHT = 46;

type Pt = { x: number; y: number };

/** Curva cúbica monótona por los puntos (Fritsch–Carlson): sin sobreoscilaciones entre datos. */
function smoothPath(p: Pt[]): string {
  const n = p.length;
  const f = (v: number) => v.toFixed(1);
  if (n === 0) return '';
  if (n === 1) return `M${f(p[0].x)} ${f(p[0].y)}`;
  const dx = p.slice(1).map((q, i) => q.x - p[i].x);
  const m = p.slice(1).map((q, i) => (q.y - p[i].y) / dx[i]);
  const t = p.map((_, i) => (i === 0 ? m[0] : i === n - 1 ? m[n - 2] : m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2));
  m.forEach((mi, i) => {
    if (mi === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      return;
    }
    const a = t[i] / mi;
    const b = t[i + 1] / mi;
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      t[i] = k * a * mi;
      t[i + 1] = k * b * mi;
    }
  });
  let d = `M${f(p[0].x)} ${f(p[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${f(p[i].x + h)} ${f(p[i].y + t[i] * h)} ${f(p[i + 1].x - h)} ${f(p[i + 1].y - t[i + 1] * h)} ${f(p[i + 1].x)} ${f(p[i + 1].y)}`;
  }
  return d;
}

export interface VolumeChartProps {
  program: Program;
}

/**
 * Progresión semanal de lo planificado: sets, kg o RIR promedio. La línea es una curva monótona (Fritsch–Carlson): suaviza
 * entre puntos sin rebasar nunca los datos (no inventa picos ni valles). Eje Y desde 0.
 */
export function VolumeChart({ program }: VolumeChartProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { weeks, currentWeek } = program;
  const [selectedIndex, setSelectedIndex] = useState(Math.max(0, weeks.findIndex((w) => w.index === currentWeek)));
  const [width, onLayout] = useChartWidth();
  const gradientId = `vol-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const [picked, setMetric] = useState<Metric>('sets');
  const hasRir = weeks.every((w) => w.rirAvg != null);
  const hasKg = weeks.some((w) => w.tonnageKg > 0);
  const options = [{ value: 'sets' as const, label: 'Sets' }, ...(hasKg ? [{ value: 'kg' as const, label: 'Kg' }] : []), ...(hasRir ? [{ value: 'rir' as const, label: 'Avg RIR' }] : [])];
  const metric = options.some((o) => o.value === picked) ? picked : 'sets';
  const { max, ticks } = chartAxis(weeks, metric);
  const plotW = width - INSET.left - INSET.right;
  const cw = plotW / weeks.length;
  const baseline = TOP + PLOT_HEIGHT;
  const xAt = (i: number) => INSET.left + cw * (i + 0.5);
  const yAt = (v: number) => TOP + PLOT_HEIGHT * (1 - v / max);

  const planned = weeks.map((w, i) => ({ x: xAt(i), y: yAt(metricValue(w, metric)) }));
  const line = smoothPath(planned);
  const area = `${line} L${planned[planned.length - 1].x.toFixed(1)} ${baseline} L${planned[0].x.toFixed(1)} ${baseline} Z`;

  // Serie ejecutada: tramos continuos solo entre datos presentes (los ausentes quedan como hueco).
  const showActual = metric === 'sets' && hasActualSeries(weeks);
  const runs: Pt[][] = [];
  let open: Pt[] = [];
  weeks.forEach((w, i) => {
    if (w.actualSets == null) {
      if (open.length) runs.push(open);
      open = [];
      return;
    }
    open.push({ x: xAt(i), y: yAt(w.actualSets) });
  });
  if (open.length) runs.push(open);
  const actualSegments = runs.map(smoothPath);

  const selectedWeek = weeks[selectedIndex];
  const totalHeight = TOP + PLOT_HEIGHT + FOOTER_HEIGHT;

  return (
    <View onLayout={onLayout}>
      {options.length > 1 ? (
        <View style={styles.metric}>
          <SegmentedControl options={options} value={metric} onChange={setMetric} accessibilityLabel="Chart value" />
        </View>
      ) : null}
      <ChartReadout {...buildReadout(program, selectedWeek, metric)} />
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
              {axisLabel(t)}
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
          <Circle cx={planned[selectedIndex].x} cy={planned[selectedIndex].y} r={7} fill={colors.pointFill} stroke={colors.textPrimary} strokeWidth={2.5} />
        </Svg>
        <ChartColumns
          count={weeks.length}
          height={totalHeight}
          inset={INSET}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
          accessibilityLabelFor={(i) => weekA11yLabel(weeks[i], currentWeek, metric)}
          renderFooter={(i, selected) => (
            <View style={styles.footer}>
              <AppText variant={selected ? 'dataStrong' : 'data'} color={selected ? 'textPrimary' : 'textMuted'}>
                {weekAxisLabel(weeks[i].index)}
              </AppText>
              <AppText variant="secondary" color={selected ? 'textPrimary' : 'textMuted'} numberOfLines={1}>
                {weeks.length > 6 ? (weekKind(weeks[i])?.[0] ?? '') : (weekKind(weeks[i]) ?? '')}
              </AppText>
              <View style={[styles.currentMark, weeks[i].index === currentWeek && styles.currentMarkOn]} />
            </View>
          )}
        />
      </View>
      {showActual ? (
        <ChartLegend>
          <LegendItem label="Planned" swatch={<View style={styles.swatchPlanned} />} />
          <LegendItem label="Performed" swatch={<View style={styles.swatchActual} />} />
        </ChartLegend>
      ) : null}
      <AppText variant="secondary" color="textMuted" style={styles.caption}>
        Planned {metric === 'sets' ? 'sets' : metric === 'kg' ? 'weight × reps' : 'reps in reserve'} · mark = current week
      </AppText>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  footer: { alignItems: 'center', gap: 2 },
  metric: { marginBottom: 8 },
  currentMark: { width: 14, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  currentMarkOn: { backgroundColor: t.colors.primary },
  swatchPlanned: { width: 18, height: 3, borderRadius: 2, backgroundColor: t.colors.primary },
  swatchActual: { width: 18, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: t.colors.textPrimary },
  caption: { marginTop: 4 },
}));
