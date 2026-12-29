import { useId } from 'react';
import { Modal, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { count, signedPct, smoothPath } from '@/components/charts/chart-model';
import { useChartWidth } from '@/components/charts/chart-parts';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { formatKg, formatShortDate, weekAxisLabel } from '@/domain/format';
import { weekRange } from '@/domain/program';
import type { Compared, LiftChange, MesocycleRecap } from '@/domain/progress';
import type { Program } from '@/domain/types';
import { weightUnit } from '@/domain/units';
import { borderWidth, createStyles, fontFamily, screenInset, spacing, useTheme } from '@/theme';

/** Día `days` del programa como fecha corta. */
function dateAt(startDate: string, days: number): string {
  const d = new Date(`${startDate}T00:00`);
  d.setDate(d.getDate() + days);
  return formatShortDate(d.toISOString());
}

/** Un mesociclo hasta su última semana cerrada: qué mejoró, cuánto se hizo de lo planificado y los récords. */
export function Recap({ program, block, recap, onClose }: { program: Program; block: number; recap: MesocycleRecap; onClose: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const weeks = program.weeks.filter((w) => w.mesocycle === block);
  const [first, last] = [weeks[0].index, weeks[weeks.length - 1].index];
  const running = weeks.find((w) => w.status === 'in-progress');
  const when =
    recap.through === last
      ? `${weekRange(first, weeks.length)}, ${dateAt(program.startDate, (first - 1) * 7)} to ${dateAt(program.startDate, last * 7 - 1)}`
      : `Through week ${recap.through}${running ? `. Week ${running.index} is in progress` : ''}`;
  const top = recap.lifts[0];
  const best = top && top.to > top.from ? top : null;
  const reach = Math.max(5, ...recap.lifts.map((l) => Math.abs(l.pct)));

  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <Screen includeBottomInset>
        <View style={styles.header}>
          <IconButton icon="chevronLeft" accessibilityLabel="Back" onPress={onClose} />
          <View style={styles.flex}>
            <SectionHeader title={`${program.mesocycles[block].name} recap`} subtitle={when} />
          </View>
        </View>

        <View>
          {/* El espacio duro no deja el número lejos de su unidad. */}
          <AppText variant="metric">{best ? `${best.title} went up ${best.to - best.from}\u00A0${weightUnit()}` : `${recap.workouts.done} of ${count(recap.workouts.planned, 'workout')} done`}</AppText>
          <AppText color="textMuted" style={styles.lead}>
            {best ? 'Your biggest improvement, by estimated one-rep max.' : recap.lifts.length ? 'No main lift went up yet, by estimated one-rep max.' : 'With two weeks of a main lift, you’ll see here how it changed.'}
          </AppText>
          {best ? <Curve lift={best} /> : null}
        </View>

        <View style={styles.section}>
          <SectionHeader title="Done and planned" />
          <Bar label="Workouts" value={recap.workouts} />
          <Bar label="Sets" value={recap.sets} />
          {recap.kg.planned || recap.kg.done ? <Bar label="Weight lifted" value={recap.kg} format={formatKg} /> : null}
          {recap.extraSets ? (
            <AppText variant="secondary" color="textMuted">
              {`Plus ${count(recap.extraSets, 'set')} of exercises that aren’t in the plan.`}
            </AppText>
          ) : null}
        </View>

        {recap.lifts.length ? (
          <View style={styles.block}>
            <SectionHeader title="Main lifts" subtitle="Estimated one-rep max, first to last week. Deload aside." />
            <View style={styles.list}>
              {recap.lifts.map((l) => {
                const size = (Math.abs(l.pct) / reach) * 46;
                const color = l.pct > 0 ? colors.success : colors.textMuted;
                return (
                  <View key={l.exerciseId} accessible accessibilityLabel={`${l.title}. ${l.from} to ${l.to} ${weightUnit()}. ${signedPct(l.pct)}`} style={styles.move}>
                    <View style={styles.between}>
                      <AppText variant="bodyStrong" style={styles.flex}>
                        {l.title}
                      </AppText>
                      <AppText variant="data" color={l.pct > 0 ? 'success' : 'textMuted'}>
                        {signedPct(l.pct)}
                      </AppText>
                    </View>
                    <View style={styles.axis}>
                      <View style={styles.axisLine} />
                      <View style={styles.axisZero} />
                      <View style={[styles.axisBar, { backgroundColor: color, width: `${size}%`, left: `${l.pct < 0 ? 50 - size : 50}%` }]} />
                      <View style={[styles.axisDot, { backgroundColor: color, left: `${50 + Math.sign(l.pct) * size}%` }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.block}>
          <SectionHeader title={recap.recordCount ? count(recap.recordCount, 'record') : 'No records yet'} subtitle={recap.recordCount ? 'The best of each exercise.' : 'A record is more weight, or more reps with the same weight, than before in this program.'} />
          <View style={styles.list}>
            {recap.records.map((r) => (
              <View key={r.title} accessible style={styles.record}>
                <Icon name="trophy" color={colors.warning} />
                <AppText variant="bodyStrong" style={styles.flex}>
                  {r.title}
                </AppText>
                <AppText variant="data">{r.kg == null ? `${r.reps} reps` : `${r.kg} ${weightUnit()} × ${r.reps}`}</AppText>
                <AppText variant="data" color="textMuted">
                  {weekAxisLabel(r.week)}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      </Screen>
    </Modal>
  );
}

const CURVE_HEIGHT = 190;

/** El 1RM estimado del ejercicio que más subió, de borde a borde. */
function Curve({ lift }: { lift: LiftChange }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [width, onLayout] = useChartWidth();
  const id = `curve-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const values = lift.points.map((p) => p.kg);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const at = values.map((v, i) => ({ x: 40 + (i * (width - 92)) / (values.length - 1), y: CURVE_HEIGHT - 52 - ((v - low) / (high - low)) * 78 }));
  const end = at[at.length - 1];
  const path = smoothPath(at);
  const text = { fontFamily: fontFamily.monoRegular, textAnchor: 'middle' as const };
  // Con muchas semanas, los rótulos no entran todos: el primero, el último y los que quepan.
  const every = Math.ceil(36 / ((width - 92) / (values.length - 1)));
  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={`From ${lift.from} to ${lift.to} ${weightUnit()}`} style={styles.curve}>
      <Svg width={width} height={CURVE_HEIGHT}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.primary} stopOpacity={0.38} />
            <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={`${path} V${CURVE_HEIGHT - 30} H${at[0].x} Z`} fill={`url(#${id})`} />
        <Path d={path} fill="none" stroke={colors.textPrimary} strokeWidth={3} />
        {at.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={p === end ? 7 : 4} fill={p === end ? colors.pointFill : colors.textPrimary} stroke={colors.textPrimary} strokeWidth={2.5} />
        ))}
        {at.map((p, i) =>
          p === end || (i % every === 0 && at.length - 1 - i >= every) ? (
            <SvgText key={i} {...text} x={p.x} y={CURVE_HEIGHT - 10} fontSize={13} fill={colors.textMuted}>
              {weekAxisLabel(lift.points[i].week)}
            </SvgText>
          ) : null,
        )}
        <SvgText {...text} x={at[0].x} y={at[0].y - 14} fontSize={13} fill={colors.textPrimary}>
          {lift.from}
        </SvgText>
        <SvgText {...text} x={end.x} y={end.y - 18} fontSize={17} fill={colors.textPrimary}>
          {`${lift.to} ${weightUnit()}`}
        </SvgText>
      </Svg>
    </View>
  );
}

function Bar({ label, value: { done, planned }, format = (n) => n.toLocaleString('en-US') }: { label: string; value: Compared; format?: (n: number) => string }) {
  const styles = useStyles();
  const text = `${Math.round(done).toLocaleString('en-US')} of ${format(planned)}`;
  return (
    <View accessible accessibilityLabel={`${label}: ${text}`} style={styles.bar}>
      <View style={styles.between}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="data" style={styles.shrink}>
          {text}
        </AppText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${planned ? Math.min(100, (done / planned) * 100) : 100}%` }]} />
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  flex: { flex: 1 },
  shrink: { flexShrink: 1, textAlign: 'right' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  lead: { paddingTop: spacing.xs },
  curve: { marginHorizontal: -screenInset },
  section: { gap: spacing.md, paddingTop: spacing.xs },
  block: { paddingTop: spacing.xs },
  list: { paddingTop: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  bar: { gap: spacing.xs },
  track: { height: 14, borderRadius: 4, borderWidth: 1.5, borderColor: t.colors.chartPlanned, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: t.colors.chartPlanned },
  move: { gap: spacing.xxs, paddingVertical: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
  axis: { height: 16, justifyContent: 'center' },
  axisLine: { height: 1, backgroundColor: t.colors.chartGrid },
  axisZero: { position: 'absolute', left: '50%', top: 1, bottom: 1, width: 1, backgroundColor: t.colors.textMuted },
  axisBar: { position: 'absolute', height: 4, top: 6 },
  axisDot: { position: 'absolute', width: 10, height: 10, top: 3, marginLeft: -5, borderRadius: 5 },
  record: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
}));
