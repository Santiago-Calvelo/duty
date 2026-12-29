/** Plan contra real: lo que muestran el gráfico semanal y el resumen de un mesociclo. */

import type { Analysis, ExerciseProgress } from '@/api/programs';

import type { Program, WeekPlan } from './types.ts';

/** Qué ejercicios suma el gráfico: todos, los principales o uno. */
export type Scope = 'all' | 'main' | { exerciseId: string };

export interface ChartWeek {
  index: number;
  kind: WeekPlan['kind'];
  deload: boolean;
  status: WeekPlan['status'];
  plannedSets: number;
  plannedKg: number;
  /** `null`: no se sabe (no llegó, o Hevy no se leyó desde entonces). No es cero. */
  doneSets: number | null;
  doneKg: number | null;
  /** % promedio del 1RM y RIR planificados. */
  pct: number | null;
  rir: number | null;
  /** 1RM estimado de lo entrenado; solo con un ejercicio y fuera de la descarga, que baja a propósito. */
  max: number | null;
  /** Peso del set más pesado, solo con un ejercicio: lo levantado o, si la semana aún no se entrenó, lo planificado. */
  top: { kg: number; done: boolean } | null;
  records: { title: string; kg: number | null; reps: number }[];
}

const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
const halves = (n: number) => Math.round(n * 2) / 2;
const halvesOrNull = (n: number | null | undefined) => (n == null ? null : halves(n));

/** Hay complementarios de los que separar a los principales. */
export const hasMains = ({ exercises }: Analysis) => exercises.some((e) => e.main) && exercises.some((e) => !e.main);

export function inScope({ exercises }: Analysis, scope: Scope): ExerciseProgress[] {
  if (scope === 'all') return exercises;
  return exercises.filter((e) => (scope === 'main' ? e.main : e.exerciseId === scope.exerciseId));
}

function topWeight({ planned, done }: ExerciseProgress['weeks'][number], status: WeekPlan['status']): ChartWeek['top'] {
  if (done?.kg) return { kg: done.kg, done: true };
  return !done && status !== 'completed' && planned?.kg ? { kg: planned.kg, done: false } : null;
}

/** Las semanas de un mesociclo, sumando los ejercicios elegidos. */
export function chartWeeks(program: Pick<Program, 'weeks'>, analysis: Analysis, scope: Scope, block: number): ChartWeek[] {
  const own = inScope(analysis, scope);
  // Los asistidos, donde más peso es más ayuda, nunca traen un peso levantado: sin ninguno, no hay línea.
  const lifted = typeof scope === 'object' && own.some((e) => e.weeks.some((w) => w.done?.kg));
  return program.weeks
    .filter((w) => w.mesocycle === block)
    .map((w) => {
      const cells = own.map((e) => ({ title: e.title, ...e.weeks[w.index - 1] }));
      const planned = cells.flatMap((c) => c.planned ?? []);
      const done = cells.flatMap((c) => c.done ?? []);
      // Sin entrenos, es un cero solo si la semana es del programa y Hevy ya se leyó.
      const known = done.length > 0 || (w.status !== 'planned' && w.index >= analysis.firstWeek && w.index <= analysis.syncedWeek);
      const pcts = planned.flatMap((p) => p.pct ?? []);
      const efforts = planned.filter((p) => p.rir != null);
      return {
        index: w.index,
        kind: w.kind,
        deload: w.deload,
        status: w.status,
        plannedSets: sum(planned.map((p) => p.sets)),
        plannedKg: sum(planned.map((p) => p.tonnageKg)),
        doneSets: known ? sum(done.map((d) => d.sets)) : null,
        doneKg: known ? sum(done.map((d) => d.tonnageKg)) : null,
        pct: pcts.length ? sum(pcts) / pcts.length : null,
        rir: efforts.length ? Math.round((sum(efforts.map((p) => p.rir! * p.sets)) / sum(efforts.map((p) => p.sets))) * 10) / 10 : null,
        max: typeof scope === 'object' && !w.deload ? halvesOrNull(done[0]?.maxKg) : null,
        top: lifted ? topWeight(cells[0], w.status) : null,
        records: cells.flatMap((c) => (c.record ? [{ title: c.title, ...c.record }] : [])),
      };
    });
}

/** Semanas de un mesociclo que ya se pueden juzgar: del programa, terminadas y leídas de Hevy enteras. */
export const closedWeeks = (program: Pick<Program, 'weeks'>, analysis: Analysis, block: number) =>
  program.weeks.filter((w) => w.mesocycle === block && w.status === 'completed' && w.index >= analysis.firstWeek && w.index < analysis.syncedWeek);

export interface LiftChange {
  exerciseId: string;
  title: string;
  points: { week: number; kg: number }[];
  from: number;
  to: number;
  /** Cambio en %, redondeado. */
  pct: number;
}

/** Cómo se movió el 1RM estimado en esas semanas, sin contar descargas; `null` si no hay datos. */
export function liftChange(e: ExerciseProgress, weeks: Pick<WeekPlan, 'index' | 'deload'>[]): LiftChange | null {
  const points = weeks.flatMap((w) => {
    const kg = w.deload ? null : e.weeks[w.index - 1].done?.maxKg;
    return kg ? [{ week: w.index, kg }] : [];
  });
  if (!points.length) return null;
  const [first, last] = [points[0].kg, points[points.length - 1].kg];
  return { exerciseId: e.exerciseId, title: e.title, points, from: halves(first), to: halves(last), pct: Math.round((last / first - 1) * 100) };
}

export interface MesocycleRecap {
  /** La última semana que entra en las cuentas. */
  through: number;
  workouts: Compared;
  sets: Compared;
  kg: Compared;
  /** Sets de ejercicios que no están en el plan. */
  extraSets: number;
  /** Principales con al menos dos semanas para comparar, del que más subió al que más bajó. */
  lifts: LiftChange[];
  recordCount: number;
  /** El mejor récord de cada ejercicio. */
  records: { title: string; kg: number | null; reps: number; week: number }[];
}
export interface Compared {
  done: number;
  planned: number;
}

/** El resumen de un mesociclo hasta su última semana cerrada; `null` si no hay ninguna. */
export function mesocycleRecap(program: Pick<Program, 'weeks'>, analysis: Analysis, block: number): MesocycleRecap | null {
  const closed = closedWeeks(program, analysis, block);
  if (!closed.length) return null;
  const at = closed.map((w) => w.index - 1);
  const total = (of: (week: number) => number) => sum(at.map(of));
  const cells = analysis.exercises.flatMap((e) => at.map((i) => ({ ...e.weeks[i], title: e.title, week: i + 1 })));
  const records = cells.flatMap((c) => (c.record ? [{ title: c.title, week: c.week, ...c.record }] : []));
  return {
    through: closed[closed.length - 1].index,
    workouts: { done: total((i) => analysis.weekWorkouts[i]), planned: total((i) => analysis.plannedWorkouts[i]) },
    sets: { done: sum(cells.map((c) => c.done?.sets ?? 0)), planned: sum(cells.map((c) => c.planned?.sets ?? 0)) },
    kg: { done: sum(cells.map((c) => c.done?.tonnageKg ?? 0)), planned: sum(cells.map((c) => c.planned?.tonnageKg ?? 0)) },
    extraSets: total((i) => analysis.weekExtraSets[i]),
    lifts: analysis.exercises
      .filter((e) => e.main)
      .flatMap((e) => liftChange(e, closed) ?? [])
      .filter((l) => l.points.length > 1)
      .sort((a, b) => b.pct - a.pct),
    recordCount: records.length,
    // Vienen por semana y cada uno supera al anterior: queda el último de cada ejercicio.
    records: [...new Map(records.map((r) => [r.title, r])).values()],
  };
}

// ---------- Ejes ----------

export interface Axis {
  min: number;
  max: number;
  ticks: number[];
}

/** Paso redondo (1, 2, 5, 10…) que divide `span` en `parts` o menos. */
function niceStep(span: number, parts: number): number {
  const rough = Math.max(1, span / parts);
  const unit = 10 ** Math.floor(Math.log10(rough));
  return unit * [1, 2, 5, 10].find((m) => m * unit >= rough)!;
}

function axis(min: number, max: number, step: number): Axis {
  return { min, max, ticks: Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step) };
}

/** Eje de barras: siempre desde 0. */
export function barAxis(values: number[]): Axis {
  const top = Math.max(1, ...values);
  const step = niceStep(top, 4);
  return axis(0, Math.ceil(top / step) * step, step);
}

/** Eje de línea: no parte de 0, porque ahí una suba de 75 a 85 no se vería. Muestra al menos `span`, para no exagerar cambios chicos. */
export function lineAxis(values: number[], span: number): Axis {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const step = niceStep(Math.max(high - low, span), 3);
  const min = Math.max(0, Math.floor(low / step) * step);
  return axis(min, Math.max(min + 2 * step, Math.ceil(high / step) * step), step);
}
