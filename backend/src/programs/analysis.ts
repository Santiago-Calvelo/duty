import type { HevyWorkoutRaw } from '../hevy/workouts';
import { averagePct, isWork, tonnage, usesOneRepMax, type PlanSet } from './plan';

export interface AnalysisContext {
  /** Lunes de la semana 1: `YYYY-MM-DD`. */
  startDate: string;
  /** Una entrada por semana del programa: si es de descarga. */
  weeks: boolean[];
  /** Como `Date.getTimezoneOffset()`: minutos a restar a UTC para tener la hora local. */
  utcOffset: number;
  routineIds: Set<string>;
  /** Ejercicios principales (`exercise_template_id`). */
  mains: Set<string>;
  types: Map<string, string | null>;
  /** Cada ejercicio de cada sesión planificada. */
  planned: PlannedEntry[];
}

export interface PlannedEntry {
  week: number;
  exerciseId: string;
  title: string;
  oneRepMax: number | null;
  sets: PlanSet[];
}

/** Un ejercicio del plan en una semana. `kg` y reps son los del set más pesado; `tonnageKg` solo cuenta donde el peso es toda la carga. */
export interface ExerciseWeek {
  planned: { sets: number; kg: number | null; repsMin: number | null; repsMax: number | null; rir: number | null; pct: number | null; tonnageKg: number } | null;
  /** `maxKg`: 1RM estimado. */
  done: { sets: number; kg: number | null; reps: number | null; maxKg: number | null; tonnageKg: number } | null;
  record: { kg: number | null; reps: number } | null;
}

export interface ExerciseProgress {
  exerciseId: string;
  title: string;
  main: boolean;
  weeks: ExerciseWeek[];
}

export interface LiftRecord {
  exerciseId: string;
  title: string;
  week: number;
  kg: number | null;
  reps: number;
}

export interface Lift {
  exerciseId: string;
  title: string;
  /** 1RM estimado: el último si subió; si no, el mejor. */
  kg: number;
  /** Solo cuando subió. */
  pct: number | null;
}

/** Lo planificado de un ejercicio en una semana, sumando los días en que aparece. */
function plannedWeek(entries: PlannedEntry[], type: string | null): ExerciseWeek['planned'] {
  if (!entries.length) return null;
  const work = entries.flatMap((e) => e.sets.filter(isWork));
  const mostReps = (s: PlanSet) => s.repsMax ?? s.repsMin ?? 0;
  const top = [...work].sort((a, b) => (b.loadValue ?? 0) - (a.loadValue ?? 0) || mostReps(b) - mostReps(a)).at(0);
  const rirs = entries.flatMap((e) => e.sets.flatMap((s) => s.rir ?? []));
  return {
    sets: work.length,
    kg: top?.loadValue ?? null,
    repsMin: top?.repsMin ?? null,
    repsMax: top?.repsMax ?? null,
    rir: rirs.length ? Math.round((rirs.reduce((a, b) => a + b, 0) / rirs.length) * 10) / 10 : null,
    pct: averagePct(entries),
    tonnageKg: tonnage(entries.map((e) => ({ type, sets: e.sets }))),
  };
}

/** Lo entrenado dentro del programa y, ejercicio por ejercicio, lo planificado para comparar. */
export function analyze(workouts: HevyWorkoutRaw[], ctx: AnalysisContext) {
  const start = Date.parse(`${ctx.startDate}T00:00:00Z`);
  const own = workouts
    .filter((w) => w.routine_id && ctx.routineIds.has(w.routine_id))
    .map((w) => ({ ...w, week: Math.floor((Date.parse(w.start_time) - ctx.utcOffset * 60_000 - start) / (7 * 86_400_000)) + 1 }))
    .filter((w) => w.week >= 1 && w.week <= ctx.weeks.length)
    .sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time));

  const weekSets = ctx.weeks.map(() => 0);
  let kg = 0;
  const records: LiftRecord[] = [];
  const top = new Map<string, { kg: number; reps: number }>();
  // 1RM estimado de cada ejercicio principal, semana a semana.
  const maxes = new Map<string, { title: string; weeks: Map<number, number> }>();
  const weekWorkouts = ctx.weeks.map(() => 0);
  const inPlan = new Set(ctx.planned.map((p) => p.exerciseId));
  // Sets de ejercicios que no están en el plan: no tienen con qué compararse.
  const weekExtraSets = ctx.weeks.map(() => 0);
  const done = new Map<string, NonNullable<ExerciseWeek['done']>>();

  for (const workout of own) {
    weekWorkouts[workout.week - 1]++;
    // Un ejercicio repetido en el mismo entreno cuenta una vez.
    const byExercise = new Map<string, HevyWorkoutRaw['exercises'][number]>();
    for (const e of workout.exercises) {
      const seen = byExercise.get(e.exercise_template_id);
      byExercise.set(e.exercise_template_id, seen ? { ...seen, sets: [...seen.sets, ...e.sets] } : e);
    }
    for (const [exerciseId, e] of byExercise) {
      const sets = e.sets.filter((s) => isWork({ setType: s.type }));
      weekSets[workout.week - 1] += sets.length;
      const type = ctx.types.get(exerciseId) ?? null;
      if (!inPlan.has(exerciseId)) weekExtraSets[workout.week - 1] += sets.length;
      const key = `${exerciseId}/${workout.week}`;
      const week = done.get(key) ?? { sets: 0, kg: null, reps: null, maxKg: null, tonnageKg: 0 };
      done.set(key, week);
      week.sets += sets.length;
      if (usesOneRepMax(type)) for (const s of sets) week.tonnageKg += (s.weight_kg ?? 0) * (s.reps ?? 0);
      // En los asistidos, más peso es más ayuda: ni suman kilos ni marcan récords.
      if (type?.includes('assisted')) continue;
      for (const s of sets) kg += (s.weight_kg ?? 0) * (s.reps ?? 0);

      const [best] = sets
        .filter((s) => s.reps)
        .map((s) => ({ kg: s.weight_kg ?? 0, reps: s.reps! }))
        .sort((a, b) => b.kg - a.kg || b.reps - a.reps);
      if (!best) continue;
      if (week.reps == null || best.kg > (week.kg ?? 0) || (best.kg === (week.kg ?? 0) && best.reps > week.reps)) [week.kg, week.reps] = [best.kg || null, best.reps];
      const before = top.get(exerciseId);
      if (!before || best.kg > before.kg || (best.kg === before.kg && best.reps > before.reps)) {
        if (before) records.push({ exerciseId, title: e.title, week: workout.week, kg: best.kg || null, reps: best.reps });
        top.set(exerciseId, best);
      }

      if (!usesOneRepMax(type)) continue;
      // Epley se aleja con series largas: solo hasta 12 reps.
      const estimates = sets.filter((s) => s.weight_kg && s.reps && s.reps <= 12).map((s) => s.weight_kg! * (s.reps === 1 ? 1 : 1 + s.reps! / 30));
      if (!estimates.length) continue;
      week.maxKg = Math.max(week.maxKg ?? 0, ...estimates);
      if (!ctx.mains.has(exerciseId)) continue;
      const lift = maxes.get(exerciseId) ?? { title: e.title, weeks: new Map<number, number>() };
      lift.weeks.set(workout.week, Math.max(lift.weeks.get(workout.week) ?? 0, ...estimates));
      maxes.set(exerciseId, lift);
    }
  }

  const lifts: Lift[] = [...maxes].map(([exerciseId, { title, weeks }]) => {
    // La descarga baja a propósito: no sirve para comparar.
    const hard = [...weeks].filter(([week]) => !ctx.weeks[week - 1]).map(([, max]) => max);
    const [first, last] = [hard[0], hard[hard.length - 1]];
    const pct = hard.length > 1 ? Math.round(((last - first) / first) * 100) : 0;
    const shown = pct > 0 ? last : Math.max(...weeks.values());
    return { exerciseId, title, kg: Math.round(shown * 2) / 2, pct: pct > 0 ? pct : null };
  });

  const exercises: ExerciseProgress[] = [...inPlan].map((exerciseId) => {
    const entries = ctx.planned.filter((p) => p.exerciseId === exerciseId);
    return {
      exerciseId,
      title: entries[0].title,
      main: ctx.mains.has(exerciseId),
      weeks: ctx.weeks.map((_, i) => {
        const week = done.get(`${exerciseId}/${i + 1}`);
        // El último de la semana es el mejor: cada récord supera al anterior.
        const record = records.findLast((r) => r.exerciseId === exerciseId && r.week === i + 1);
        return {
          planned: plannedWeek(entries.filter((e) => e.week === i + 1), ctx.types.get(exerciseId) ?? null),
          done: week ? { ...week, tonnageKg: Math.round(week.tonnageKg), maxKg: week.maxKg && Math.round(week.maxKg * 10) / 10 } : null,
          record: record ? { kg: record.kg, reps: record.reps } : null,
        };
      }),
    };
  });

  // `lifts`, `weekSets`, `sets` y `kg` los usan las versiones de la app anteriores a `exercises`.
  return { exercises, weekWorkouts, weekExtraSets, workouts: own.length, sets: weekSets.reduce((a, b) => a + b, 0), kg: Math.round(kg), weekSets, records, lifts };
}
