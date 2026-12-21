import { formatSignedPercent, weekAxisLabel } from '@/domain/format';
import { niceAxisMax, weeklyVolumeChange } from '@/domain/metrics';
import type { Program, WeekPlan } from '@/domain/types';

import type { ChartReadoutProps } from './chart-parts';

export const WEEK_STATUS_LABEL: Record<WeekPlan['status'], string> = {
  completed: 'completada',
  'in-progress': 'en curso',
  planned: 'planificada',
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
  const actual = week.actualSets == null ? 'sin datos de ejecución' : `${week.actualSets} sets ejecutados`;
  const current = week.index === currentWeek ? ', semana actual' : '';
  return `Semana ${week.index}: ${week.plannedSets} sets planificados, ${actual}, ${WEEK_STATUS_LABEL[week.status]}${current}`;
}

/** Lectura del dato seleccionado, derivada siempre de los datos fuente. */
export function buildReadout(program: Program, week: WeekPlan): ChartReadoutProps {
  const change = weeklyVolumeChange(program, week.index);
  const text = formatSignedPercent(change);
  return {
    title: `Semana ${week.index} · ${WEEK_STATUS_LABEL[week.status]}`,
    planned: `${week.plannedSets} sets planificados`,
    actual: week.actualSets == null ? 'Ejecutado: sin datos' : `Ejecutado: ${week.actualSets} sets`,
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
