import { formatRir, formatSignedPercent, weekAxisLabel } from '@/domain/format';
import { niceAxisMax, weeklyVolumeChange } from '@/domain/metrics';
import type { Program, WeekPlan } from '@/domain/types';

import type { ChartReadoutProps } from './chart-parts';

export const WEEK_STATUS_LABEL: Record<WeekPlan['status'], string> = {
  completed: 'completed',
  'in-progress': 'in progress',
  planned: 'planned',
};

export type Metric = 'sets' | 'kg' | 'rir';

export const metricValue = (w: WeekPlan, metric: Metric) => (metric === 'sets' ? w.plannedSets : metric === 'kg' ? w.tonnageKg : (w.rirAvg ?? 0));

/** Máximo y marcas del eje Y; siempre parte de 0. */
export function chartAxis(weeks: WeekPlan[], metric: Metric): { max: number; ticks: number[] } {
  const values = weeks.flatMap((w) => [metricValue(w, metric), metric === 'sets' ? (w.actualSets ?? 0) : 0]);
  const rough = Math.max(1, ...values) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = metric === 'sets' ? 25 : metric === 'rir' ? 1 : unit * [1, 2, 5, 10].find((m) => m * unit >= rough)!;
  const max = niceAxisMax(values, step);
  return { max, ticks: Array.from({ length: Math.round(max / step) + 1 }, (_, k) => k * step) };
}

export const axisLabel = (n: number) => (n >= 1000 ? `${n / 1000}k` : String(n));

export const KIND_LABEL = { normal: 'Normal', load: 'Load', deload: 'Deload' } as const;
export const weekKind = (w: WeekPlan) => (w.kind ? KIND_LABEL[w.kind] : w.deload ? 'Deload' : null);

const kgText = (n: number) => `${Math.round(n).toLocaleString('en-US')} kg`;

export function hasActualSeries(weeks: WeekPlan[]): boolean {
  return weeks.some((w) => w.actualSets != null);
}

/** Texto accesible por columna: dato, unidad, estado y si es la semana actual. */
export function weekA11yLabel(week: WeekPlan, currentWeek: number, metric: Metric = 'sets'): string {
  if (metric !== 'sets') {
    const value = metric === 'kg' ? `${kgText(week.tonnageKg)} planned` : `average RIR ${week.rirAvg}`;
    return `Week ${week.index}, ${weekKind(week) ?? WEEK_STATUS_LABEL[week.status]}: ${value}${week.index === currentWeek ? ', current week' : ''}`;
  }
  const actual = week.actualSets == null ? (formatRir(week.rir) ?? 'no RIR') : `${week.actualSets} sets performed`;
  const current = week.index === currentWeek ? ', current week' : '';
  return `Week ${week.index}: ${week.plannedSets} planned sets, ${actual}, ${week.deload ? 'deload' : WEEK_STATUS_LABEL[week.status]}${current}`;
}

/** Lectura del dato seleccionado, derivada siempre de los datos fuente. */
export function buildReadout(program: Program, week: WeekPlan, metric: Metric = 'sets'): ChartReadoutProps {
  const before = program.weeks.find((w) => w.index === week.index - 1);
  const change = metric === 'sets' ? weeklyVolumeChange(program, week.index) : metric === 'kg' && before?.tonnageKg ? (week.tonnageKg - before.tonnageKg) / before.tonnageKg : null;
  const text = formatSignedPercent(change);
  const kind = weekKind(week);
  return {
    title: `Week ${week.index} · ${kind?.toLowerCase() ?? WEEK_STATUS_LABEL[week.status]}`,
    planned: metric === 'sets' ? `${week.plannedSets} planned sets` : metric === 'kg' ? `${kgText(week.tonnageKg)} planned` : `RIR ${week.rirAvg} on average`,
    actual: metric !== 'sets' ? null : week.actualSets == null ? formatRir(week.rir) : `Performed: ${week.actualSets} sets`,
    delta:
      change == null || text == null
        ? null
        : {
            text,
            direction: change > 0 ? 'up' : change < 0 ? 'down' : 'flat',
            reference: `vs ${weekAxisLabel(week.index - 1)}`,
          },
  };
}
