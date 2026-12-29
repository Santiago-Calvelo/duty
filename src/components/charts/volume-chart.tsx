import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { Analysis } from '@/api/programs';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { weekAxisLabel } from '@/domain/format';
import { barAxis, chartWeeks, inScope, lineAxis, type Scope } from '@/domain/progress';
import type { Program } from '@/domain/types';
import { weightUnit } from '@/domain/units';
import { borderWidth, createStyles, fontFamily, minTouchTarget, radius, spacing, useTheme } from '@/theme';

import { axisLabel, buildReadout, smoothPath, weekA11yLabel, weekKind } from './chart-model';
import { ChartColumns, useChartWidth } from './chart-parts';

type LineKey = 'top' | 'load' | 'rir';

/** Franja de los récords, sobre las barras. */
const TOP = 30;
const PLOT_HEIGHT = 128;
const FOOTER_HEIGHT = 54;
const BASELINE = TOP + PLOT_HEIGHT;
const TOTAL_HEIGHT = BASELINE + FOOTER_HEIGHT;
const OUTLINE = 1.5;

export interface VolumeChartProps {
  program: Program;
  analysis: Analysis;
  /** Posición del mesociclo, desde 0. */
  block: number;
  scope: Scope;
}

/**
 * Un mesociclo, semana a semana: barras con lo hecho dentro del contorno de lo planificado (si lo supera, un corte marca el plan), una línea de intensidad con su
 * propio eje y los récords arriba. Línea punteada = planificado (% del 1RM o RIR); continua = real (peso máximo o 1RM estimado de un ejercicio).
 * Los botones de abajo son a la vez la leyenda.
 */
export function VolumeChart({ program, analysis, block, scope }: VolumeChartProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [width, onLayout] = useChartWidth();
  const [picked, setPicked] = useState<number | null>(null);
  const [wantsKg, setWantsKg] = useState(false);
  const [shown, setShown] = useState({ done: true, planned: true, records: true });
  const [wantedLine, setLine] = useState<LineKey | null>('top');

  const weeks = chartWeeks(program, analysis, scope, block);
  const exercise = typeof scope === 'object' ? inScope(analysis, scope)[0] : undefined;
  const now = weeks.findIndex((w) => w.index === program.currentWeek);
  const pickedAt = weeks.findIndex((w) => w.index === picked);
  const selected = pickedAt >= 0 ? pickedAt : now >= 0 ? now : weeks.length - 1;
  const week = weeks[selected];

  // Lo que no tiene datos no se ofrece: un ejercicio sin peso no tiene kilos ni 1RM.
  const hasKg = weeks.some((w) => w.plannedKg > 0 || w.doneKg);
  const has = {
    done: weeks.some((w) => w.doneSets != null),
    top: weeks.some((w) => w.top),
    load: weeks.some((w) => (exercise ? w.max : w.pct) != null),
    rir: weeks.some((w) => w.rir != null),
    records: weeks.some((w) => w.records.length > 0),
  };
  const kg = wantsKg && hasKg;
  // Entre varios ejercicios ganaría siempre el más pesado: ahí, en vez del peso máximo va el % del 1RM.
  const wanted = wantedLine === 'top' && !exercise ? 'load' : wantedLine;
  const line = wanted && has[wanted] ? wanted : null;

  const inset = { left: 38, right: line ? 42 : spacing.xs };
  const cw = (width - inset.left - inset.right) / weeks.length;
  // Los números de semana necesitan unos 20 px: si no entran, se rotula una de cada varias, siempre con la elegida.
  const every = Math.ceil(20 / cw);
  const barWidth = Math.min(34, cw * 0.62);
  const xAt = (i: number) => inset.left + cw * (i + 0.5);
  const plannedOf = weeks.map((w) => (kg ? w.plannedKg : w.plannedSets));
  const doneOf = weeks.map((w) => (kg ? w.doneKg : w.doneSets) ?? 0);
  const bars = barAxis([...plannedOf, ...doneOf]);
  const yBar = (v: number) => TOP + PLOT_HEIGHT * (1 - v / bars.max);

  const values = weeks.flatMap((w, i) => {
    const value = line === 'top' ? w.top?.kg : line === 'rir' ? w.rir : exercise ? w.max : w.pct;
    const real = line === 'top' ? !!w.top?.done : line === 'load' && !!exercise;
    return value == null ? [] : [{ i, value, real }];
  });
  const axis = line ? lineAxis(values.map((v) => v.value), line === 'rir' ? 4 : exercise ? values[0].value * 0.1 : 20) : null;
  const yLine = (v: number) => TOP + 8 + (PLOT_HEIGHT - 8) * (1 - (v - axis!.min) / (axis!.max - axis!.min));
  const points = axis ? values.map(({ i, value, real }) => ({ i, real, x: xAt(i), y: yLine(value) })) : [];
  // Lo real va siempre antes que lo planificado: la punteada sigue desde el último punto real.
  const done = points.filter((p) => p.real);
  const paths = [
    { d: smoothPath(done), dash: undefined },
    { d: smoothPath(points.slice(Math.max(0, done.length - 1))), dash: '5 5' },
  ];

  const readout = buildReadout(week, analysis, kg, exercise);
  const unitLabel = `Volume (${weightUnit()})`;
  const toggle = (key: keyof typeof shown) => () => setShown({ ...shown, [key]: !shown[key] });
  const toggleLine = (key: LineKey) => () => setLine(line === key ? null : key);

  return (
    <View onLayout={onLayout} style={styles.chart}>
      <View style={styles.readout} accessibilityLiveRegion="polite">
        <View style={styles.between}>
          <AppText variant="bodyStrong" style={styles.shrink}>
            {readout.title}
          </AppText>
          <AppText variant="secondary" color="textMuted">
            {readout.status}
          </AppText>
        </View>
        <AppText variant="secondaryStrong" color="highlight">
          {readout.amount}
        </AppText>
        <AppText variant="secondary" color="textMuted">
          {readout.detail ?? ' '}
        </AppText>
      </View>

      <View>
        <View style={[styles.between, styles.axisRow]}>
          {hasKg ? (
            <View style={styles.units} accessibilityRole="radiogroup" accessibilityLabel="Bars show">
              <Unit label="Sets" selected={!kg} onPress={() => setWantsKg(false)} />
              <Unit label={unitLabel} selected={kg} onPress={() => setWantsKg(true)} />
            </View>
          ) : (
            <AppText variant="secondary" color="textMuted">
              Sets
            </AppText>
          )}
          {line ? (
            <AppText variant="secondary" color="textMuted">
              {line === 'top' ? `Top weight, ${weightUnit()}` : line === 'rir' ? 'RIR' : exercise ? `Est. 1RM, ${weightUnit()}` : '% of 1RM'}
            </AppText>
          ) : null}
        </View>
        <View style={styles.plot}>
          <Svg width={width} height={TOTAL_HEIGHT} style={StyleSheet.absoluteFill} pointerEvents="none">
            {bars.ticks.map((t) => (
              <Line key={t} x1={inset.left} x2={width - inset.right} y1={yBar(t)} y2={yBar(t)} stroke={colors.chartGrid} strokeWidth={1} strokeOpacity={t === 0 ? 1 : 0.55} />
            ))}
            {bars.ticks.map((t) => (
              <SvgText key={`l${t}`} x={inset.left - 8} y={yBar(t) + 4} fontSize={12} fontFamily={fontFamily.monoRegular} fill={colors.textMuted} textAnchor="end">
                {axisLabel(t)}
              </SvgText>
            ))}
            {axis?.ticks.map((t) => (
              <SvgText key={`r${t}`} x={width - inset.right + 7} y={yLine(t) + 4} fontSize={12} fontFamily={fontFamily.monoRegular} fill={colors.textMuted}>
                {line === 'load' && !exercise ? `${t}%` : t}
              </SvgText>
            ))}
            {weeks.map((w, i) => {
              const color = i === selected ? colors.chartSelected : colors.chartPlanned;
              const bar = { x: xAt(i) - barWidth / 2, width: barWidth, rx: 4 };
              // El trazo del contorno sobresale medio grosor por lado: el relleno llega hasta ese mismo borde.
              const fill = { x: bar.x - OUTLINE / 2, width: barWidth + OUTLINE, rx: 4 + OUTLINE / 2 };
              const planned = shown.planned && plannedOf[i] > 0;
              const exceeded = shown.done && doneOf[i] > plannedOf[i];
              return [
                shown.done && doneOf[i] > 0 ? <Rect key={`d${w.index}`} {...fill} y={yBar(doneOf[i])} height={BASELINE - yBar(doneOf[i])} fill={color} /> : null,
                planned && !exceeded ? <Rect key={`p${w.index}`} {...bar} y={yBar(plannedOf[i])} height={BASELINE - yBar(plannedOf[i])} fill="none" stroke={color} strokeWidth={OUTLINE} /> : null,
                planned && exceeded ? <Rect key={`c${w.index}`} x={fill.x} width={fill.width} y={yBar(plannedOf[i]) - 1} height={2} fill={colors.ambientBase} /> : null,
              ];
            })}
            {/* Un halo del color del fondo separa la línea de las barras. */}
            {paths.map((p) => (
              <Path key={`h${p.dash}`} d={p.d} stroke={colors.ambientBase} strokeWidth={6} strokeOpacity={0.55} fill="none" />
            ))}
            {paths.map((p) => (
              <Path key={`s${p.dash}`} d={p.d} stroke={colors.textPrimary} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={p.dash} fill="none" />
            ))}
            {points.map((p) => (
              <Circle key={p.i} cx={p.x} cy={p.y} r={p.i === selected ? 6 : 4} fill={p.real && p.i !== selected ? colors.textPrimary : colors.pointFill} stroke={colors.textPrimary} strokeWidth={2} />
            ))}
          </Svg>
          <ChartColumns
            count={weeks.length}
            height={TOTAL_HEIGHT}
            inset={inset}
            selectedIndex={selected}
            onSelect={(i) => setPicked(weeks[i].index)}
            accessibilityLabelFor={(i) => weekA11yLabel(buildReadout(weeks[i], analysis, kg, exercise), weeks[i].records.length)}
            renderFooter={(i, isSelected) => (
              <View style={styles.footer}>
                <AppText variant={isSelected ? 'dataStrong' : 'data'} color={isSelected ? 'textPrimary' : 'textMuted'} maxFontSizeMultiplier={1.2} numberOfLines={1}>
                  {(i - selected) % every !== 0 ? ' ' : cw < 34 ? weeks[i].index : weekAxisLabel(weeks[i].index)}
                </AppText>
                <AppText variant="secondary" color={isSelected ? 'textPrimary' : 'textMuted'} maxFontSizeMultiplier={1.2} numberOfLines={1}>
                  {cw < 48 ? (weekKind(weeks[i])?.[0] ?? '') : (weekKind(weeks[i]) ?? '')}
                </AppText>
                <View style={[styles.currentMark, i === now && styles.currentMarkOn]} />
              </View>
            )}
          />
          {shown.records
            ? weeks.map((w, i) =>
                w.records.length ? (
                  <View key={w.index} pointerEvents="none" style={[styles.trophy, { left: xAt(i) - 20 }]}>
                    <Icon name="trophy" size={cw < 24 ? 14 : 18} color={colors.warning} />
                    {w.records.length > 1 && cw >= 34 ? (
                      <AppText variant="data" color="warning" maxFontSizeMultiplier={1.2}>
                        {w.records.length}
                      </AppText>
                    ) : null}
                  </View>
                ) : null,
              )
            : null}
        </View>
        {shown.records && has.records ? (
          <View style={styles.records}>
            {week.records.length ? (
              <>
                <Icon name="trophy" size={16} color={colors.warning} />
                <AppText variant="secondaryStrong" color="warning" style={styles.shrink}>
                  {exercise ? 'New record' : week.records.map((r) => (r.kg == null ? `${r.title} ${r.reps} reps` : `${r.title} ${r.kg}\u00A0${weightUnit()}`)).join(', ')}
                </AppText>
              </>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.chips} accessibilityLabel="Show in the chart">
        {has.done ? <Chip label="Done" on={shown.done} onPress={toggle('done')} swatch={<View style={[styles.swatch, styles.swatchDone]} />} /> : null}
        <Chip label="Planned" on={shown.planned} onPress={toggle('planned')} swatch={<View style={[styles.swatch, styles.swatchPlanned]} />} />
        {has.top ? <Chip label="Top weight" on={line === 'top'} onPress={toggleLine('top')} swatch={<LineSwatch dashed={false} />} /> : null}
        {has.load ? <Chip label={exercise ? 'Est. 1RM' : '% of 1RM'} on={line === 'load'} onPress={toggleLine('load')} swatch={<LineSwatch dashed={!exercise} />} /> : null}
        {has.rir ? <Chip label="RIR" on={line === 'rir'} onPress={toggleLine('rir')} swatch={<LineSwatch dashed />} /> : null}
        {has.records ? <Chip label="Records" on={shown.records} onPress={toggle('records')} swatch={<Icon name="trophy" size={18} color={colors.warning} />} /> : null}
      </View>
    </View>
  );
}

function LineSwatch({ dashed }: { dashed: boolean }) {
  const { colors } = useTheme();
  return (
    <Svg width={18} height={4}>
      <Line x1={0} x2={18} y1={2} y2={2} stroke={colors.textPrimary} strokeWidth={2.5} strokeDasharray={dashed ? '5 3' : undefined} />
    </Svg>
  );
}

function Unit({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected} onPress={onPress} style={({ pressed }) => [styles.unit, pressed && styles.pressed]}>
      <AppText variant={selected ? 'secondaryStrong' : 'secondary'} color={selected ? 'primary' : 'textMuted'} style={selected && styles.underline}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Muestra u oculta una serie. Apagado se distingue también por el tachado, no solo por el color. */
function Chip({ label, on, onPress, swatch }: { label: string; on: boolean; onPress: () => void; swatch: ReactNode }) {
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}>
      <View style={!on && styles.dim}>{swatch}</View>
      <AppText variant="secondaryStrong" color={on ? 'textPrimary' : 'textMuted'} style={!on && styles.off}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  chart: { gap: spacing.sm },
  readout: { gap: 2 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  shrink: { flexShrink: 1 },
  axisRow: { minHeight: minTouchTarget },
  units: { flexDirection: 'row', marginLeft: -spacing.xs },
  unit: { minWidth: minTouchTarget, minHeight: minTouchTarget, paddingHorizontal: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  plot: { height: TOTAL_HEIGHT },
  footer: { alignItems: 'center', gap: 2 },
  currentMark: { width: 14, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  currentMarkOn: { backgroundColor: t.colors.primary },
  trophy: { position: 'absolute', top: 4, width: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  // Alto fijo para dos líneas: al cambiar de semana, lo de abajo no salta.
  records: { minHeight: 40, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, paddingTop: spacing.xxs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: minTouchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: borderWidth.hairline, borderColor: t.colors.border },
  chipOn: { borderColor: t.colors.borderStrong, backgroundColor: t.colors.controlFill },
  off: { textDecorationLine: 'line-through' },
  dim: { opacity: 0.35 },
  pressed: { opacity: 0.8 },
  swatch: { width: 14, height: 14, borderRadius: 3 },
  swatchDone: { backgroundColor: t.colors.chartPlanned },
  swatchPlanned: { borderWidth: 1.5, borderColor: t.colors.chartPlanned },
}));
