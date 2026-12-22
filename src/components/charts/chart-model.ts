import { formatRir, formatSignedPercent, weekAxisLabel } from '@/domain/format';
import { niceAxisMax, weeklyVolumeChange } from '@/domain/metrics';
import type { Program, WeekPlan } from '@/domain/types';

import type { ChartReadoutProps } from './chart-parts';

export const WEEK_STATUS_LABEL: Record<WeekPlan['status'], string> = {
  completed: 'completed',
  'in-progress': 'in progress',
  planned: 'planned',
};

/** Máximo del eje Y: considera planificado y ejecutado; siempre parte de 0. */
export function chartAxisMax(weeks: WeekPlan[]): number {
  return niceAxisMax(weeks.flatMap((w) => [w.plannedSets, w.actualSets ?? 0]));
}

export function hasActualSeries(weeks: WeekPlan[]): boolean {
  return weeks.some((w) => w.actualSets != null);
}

/** Texto accesible por columna: dato, unidad, estado y si es la semana actual. */
export function weekA11yLabel(week: WeekPlan, currentWeek: number): string {
  const actual = week.actualSets == null ? (formatRir(week.rir) ?? 'no RIR') : `${week.actualSets} sets performed`;
  const current = week.index === currentWeek ? ', current week' : '';
  return `Week ${week.index}: ${week.plannedSets} planned sets, ${actual}, ${week.deload ? 'deload' : WEEK_STATUS_LABEL[week.status]}${current}`;
}

/** Lectura del dato seleccionado, derivada siempre de los datos fuente. */
export function buildReadout(program: Program, week: WeekPlan): ChartReadoutProps {
  const change = weeklyVolumeChange(program, week.index);
  const text = formatSignedPercent(change);
  return {
    title: `Week ${week.index} · ${week.deload ? 'deload' : WEEK_STATUS_LABEL[week.status]}`,
    planned: `${week.plannedSets} planned sets`,
    actual: week.actualSets == null ? formatRir(week.rir) : `Performed: ${week.actualSets} sets`,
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
