import type { HevyWorkoutRaw } from '../hevy/workouts';
import { isWork, usesOneRepMax } from './plan';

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

/** Lo entrenado dentro del programa. Solo mide avances: nada se compara contra lo planificado. */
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

  for (const workout of own) {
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
      // En los asistidos, más peso es más ayuda: ni suman kilos ni marcan récords.
      if (type?.includes('assisted')) continue;
      for (const s of sets) kg += (s.weight_kg ?? 0) * (s.reps ?? 0);

      const [best] = sets
        .filter((s) => s.reps)
        .map((s) => ({ kg: s.weight_kg ?? 0, reps: s.reps! }))
        .sort((a, b) => b.kg - a.kg || b.reps - a.reps);
      if (!best) continue;
      const before = top.get(exerciseId);
      if (!before || best.kg > before.kg || (best.kg === before.kg && best.reps > before.reps)) {
        if (before) records.push({ exerciseId, title: e.title, week: workout.week, kg: best.kg || null, reps: best.reps });
        top.set(exerciseId, best);
      }

      if (!ctx.mains.has(exerciseId) || !usesOneRepMax(type)) continue;
      // Epley se aleja con series largas: solo hasta 12 reps.
      const estimates = sets.filter((s) => s.weight_kg && s.reps && s.reps <= 12).map((s) => s.weight_kg! * (s.reps === 1 ? 1 : 1 + s.reps! / 30));
      if (!estimates.length) continue;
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

  return { workouts: own.length, sets: weekSets.reduce((a, b) => a + b, 0), kg: Math.round(kg), weekSets, records, lifts };
}
