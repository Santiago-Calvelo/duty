import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { weekAxisLabel } from '@/domain/format';
import type { Program } from '@/domain/types';
import { weightUnit } from '@/domain/units';
import { createStyles, fontFamily, useTheme } from '@/theme';

import { axisLabel, buildReadout, chartAxis, hasActualSeries, metricValue, pctAxis, weekA11yLabel, weekKind, type Metric } from './chart-model';
import { ChartColumns, ChartLegend, ChartReadout, LegendItem, useChartWidth, type ChartInset } from './chart-parts';

const INSET: ChartInset = { left: 34, right: 8 };
/** Con lugar para el eje del % del 1RM. */
const INSET_PCT: ChartInset = { left: 34, right: 42 };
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
 * Progresión semanal de lo planificado: sets, kg o RIR promedio. Los sets van en barras y, encima, el % del 1RM en una línea
 * con su propio eje: así se ve que con menos sets puede haber más intensidad. Las líneas son curvas monótonas
 * (Fritsch–Carlson): suavizan entre puntos sin rebasar nunca los datos. El eje izquierdo parte de 0.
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
  const options = [{ value: 'sets' as const, label: 'Sets' }, ...(hasKg ? [{ value: 'kg' as const, label: weightUnit() === 'lbs' ? 'Lbs' : 'Kg' }] : []), ...(hasRir ? [{ value: 'rir' as const, label: 'Avg RIR' }] : [])];
  const metric = options.some((o) => o.value === picked) ? picked : 'sets';
  const { max, ticks } = chartAxis(weeks, metric);
  const bars = metric === 'sets';
  const withPct = bars && weeks.every((w) => w.pctAvg != null);
  const pct = withPct ? pctAxis(weeks) : null;
  const inset = pct ? INSET_PCT : INSET;
  const plotW = width - inset.left - inset.right;
  const cw = plotW / weeks.length;
  const baseline = TOP + PLOT_HEIGHT;
  const xAt = (i: number) => inset.left + cw * (i + 0.5);
  const yAt = (v: number) => TOP + PLOT_HEIGHT * (1 - v / max);

  const barWidth = Math.min(36, cw * 0.62);
  const yPct = (v: number) => TOP + PLOT_HEIGHT * (1 - (v - pct!.min) / (pct!.max - pct!.min));

  // La línea: el % del 1RM sobre las barras o el valor elegido. Sin 1RM, quedan solo las barras.
  const planned = bars ? (pct ? weeks.map((w, i) => ({ x: xAt(i), y: yPct(w.pctAvg!) })) : []) : weeks.map((w, i) => ({ x: xAt(i), y: yAt(metricValue(w, metric)) }));
  const lineColor = bars ? colors.textPrimary : colors.primary;
  const line = smoothPath(planned);
  const area = bars ? '' : `${line} L${planned[planned.length - 1].x.toFixed(1)} ${baseline} L${planned[0].x.toFixed(1)} ${baseline} Z`;

  // Serie ejecutada: tramos continuos solo entre datos presentes (los ausentes quedan como hueco).
  const showActual = bars && hasActualSeries(weeks);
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
                x1={inset.left}
                x2={width - inset.right}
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
              x={inset.left - 8}
              y={yAt(t) + 4}
              fontSize={12}
              fontFamily={fontFamily.monoRegular}
              fill={colors.textMuted}
              textAnchor="end"
            >
              {axisLabel(t)}
            </SvgText>
          ))}
          {pct?.ticks.map((t) => (
            <SvgText key={`p${t}`} x={width - inset.right + 6} y={yPct(t) + 4} fontSize={12} fontFamily={fontFamily.monoRegular} fill={colors.textMuted}>
              {`${t}%`}
            </SvgText>
          ))}
          {bars
            ? weeks.map((w, i) => (
                <Rect key={`b${i}`} x={xAt(i) - barWidth / 2} y={yAt(w.plannedSets)} width={barWidth} height={baseline - yAt(w.plannedSets)} rx={3} fill={colors.chartPlanned} fillOpacity={i === selectedIndex ? 1 : 0.65} />
              ))
            : <Path d={area} fill={`url(#${gradientId})`} />}
          <Path d={line} stroke={lineColor} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
          {showActual
            ? actualSegments.map((d) => (
                <Path key={d} d={d} stroke={colors.textPrimary} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" fill="none" />
              ))
            : null}
          {planned.map((p, i) => (i === selectedIndex ? null : <Circle key={i} cx={p.x} cy={p.y} r={4} fill={lineColor} />))}
          {showActual
            ? weeks.map((w, i) =>
                w.actualSets == null ? null : (
                  <Rect key={`a${i}`} x={xAt(i) - 4} y={yAt(w.actualSets) - 4} width={8} height={8} fill={colors.textPrimary} />
                ),
              )
            : null}
          {planned.length ? <Circle cx={planned[selectedIndex].x} cy={planned[selectedIndex].y} r={7} fill={colors.pointFill} stroke={colors.textPrimary} strokeWidth={2.5} /> : null}
        </Svg>
        <ChartColumns
          count={weeks.length}
          height={totalHeight}
          inset={inset}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
          accessibilityLabelFor={(i) => weekA11yLabel(weeks[i], currentWeek, metric)}
          renderFooter={(i, selected) => (
            <View style={styles.footer}>
              <AppText variant={selected ? 'dataStrong' : 'data'} color={selected ? 'textPrimary' : 'textMuted'}>
                {weekAxisLabel(weeks[i].index)}
              </AppText>
              <AppText variant="secondary" color={selected ? 'textPrimary' : 'textMuted'} numberOfLines={1}>
                {weeks.length > 6 || cw < 46 ? (weekKind(weeks[i])?.[0] ?? '') : (weekKind(weeks[i]) ?? '')}
              </AppText>
              <View style={[styles.currentMark, weeks[i].index === currentWeek && styles.currentMarkOn]} />
            </View>
          )}
        />
      </View>
      {showActual || pct ? (
        <ChartLegend>
          <LegendItem label="Planned sets" swatch={<View style={styles.swatchPlanned} />} />
          {pct ? <LegendItem label="Average % of 1RM" swatch={<View style={styles.swatchPct} />} /> : null}
          {showActual ? <LegendItem label="Performed" swatch={<View style={styles.swatchActual} />} /> : null}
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
  swatchPlanned: { width: 12, height: 12, borderRadius: 3, backgroundColor: t.colors.chartPlanned },
  swatchPct: { width: 18, height: 3, borderRadius: 2, backgroundColor: t.colors.textPrimary },
  swatchActual: { width: 18, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: t.colors.textPrimary },
  caption: { marginTop: 4 },
}));
