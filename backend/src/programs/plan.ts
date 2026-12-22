import type { HevyRoutineRaw } from '../hevy/routes';

/** Reglas de un mesociclo: generan una propuesta que el usuario ajusta semana a semana (RN-28, RN-31). */
export interface Progression {
  /** Kilos que se suman cada semana de carga. */
  stepKg: number;
  rirStart: number;
  rirEnd: number;
  /** La última semana del bloque es de descarga. */
  deload: boolean;
  /** Reducción en la descarga, en porcentaje (RN-35). */
  deloadLoadPct: number;
  deloadSetsPct: number;
}

export interface Block {
  weeks: number;
  progression: Progression;
}

export interface PlanSet {
  setType: string;
  repsMin: number | null;
  repsMax: number | null;
  loadValue: number | null;
  rir: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  customMetric: number | null;
}

export interface WeekRule {
  /** Semana dentro del programa, desde 1. */
  week: number;
  block: number;
  deload: boolean;
  rir: number;
  rules: Progression;
}

export const isWork = (s: { setType: string }) => s.setType !== 'warmup';
const round = (n: number, step = 0.01) => Math.round(Math.round(n / step) * step * 100) / 100;

type RawExercise = NonNullable<HevyRoutineRaw['exercises']>[number];

export const setsFromHevy = (e: RawExercise): PlanSet[] =>
  (e.sets ?? []).map((s) => ({
    setType: s.type,
    repsMin: s.rep_range?.start ?? s.reps ?? null,
    repsMax: s.rep_range?.end ?? s.reps ?? null,
    loadValue: s.weight_kg ?? null,
    rir: null,
    durationSeconds: s.duration_seconds ?? null,
    distanceMeters: s.distance_meters ?? null,
    customMetric: s.custom_metric ?? null,
  }));

/** Todas las semanas del programa; el RIR va de `rirStart` a `rirEnd` a lo largo de las semanas de carga. */
export function weekRules(blocks: Block[]): WeekRule[] {
  const out: WeekRule[] = [];
  blocks.forEach(({ weeks, progression: rules }, block) => {
    const loading = rules.deload ? weeks - 1 : weeks;
    for (let i = 0; i < weeks; i++) {
      const deload = i >= loading;
      const rir = deload || loading < 2 ? rules.rirStart : Math.round(rules.rirStart + ((rules.rirEnd - rules.rirStart) * i) / (loading - 1));
      out.push({ week: out.length + 1, block, deload, rir, rules });
    }
  });
  return out;
}

// En los ejercicios asistidos el peso es la ayuda: progresar es quitarla.
const direction = (exerciseType: string | null) => (exerciseType === 'bodyweight_assisted_reps' ? -1 : 1);
const deloaded = (kg: number, pct: number, dir: number) => round(kg * (1 - (dir * pct) / 100), 0.5);
const stepped = (kg: number, step: number, dir: number) => Math.max(0, round(kg + dir * step));

/** Propuesta de sets de un ejercicio para cada semana, a partir de los de la rutina de Hevy. */
export function generate(base: PlanSet[], weeks: WeekRule[], exerciseType: string | null): PlanSet[][] {
  const dir = direction(exerciseType);
  let current = base;
  return weeks.map(({ week, deload, rir, rules }) => {
    const withRir = (s: PlanSet) => ({ ...s, rir: s.setType === 'normal' && s.durationSeconds == null && s.distanceMeters == null ? rir : null });
    if (deload) {
      let left = Math.ceil(base.filter(isWork).length * (1 - rules.deloadSetsPct / 100));
      return current
        .filter((s) => !isWork(s) || left-- > 0)
        .map((s) => withRir(isWork(s) && s.loadValue != null ? { ...s, loadValue: deloaded(s.loadValue, rules.deloadLoadPct, dir) } : s));
    }
    // El primer peso es el de la rutina; cada bloque sigue desde la última semana de carga del anterior.
    if (week > 1) current = current.map((s) => (isWork(s) && s.loadValue != null ? { ...s, loadValue: stepped(s.loadValue, rules.stepKg, dir) } : s));
    return current.map(withRir);
  });
}

/** Cambia el incremento semanal de un ejercicio desde `fromWeek`; las semanas anteriores no se tocan (RN-34). */
export function restep(sets: PlanSet[][], weeks: WeekRule[], fromWeek: number, stepKg: number, exerciseType: string | null): PlanSet[][] {
  const dir = direction(exerciseType);
  // Los pesos parten de la última semana de carga hasta `fromWeek` (la semana 1 nunca es de descarga).
  const start = weeks.findLastIndex((w) => w.week <= fromWeek && !w.deload);
  let loads = sets[start].filter(isWork).map((s) => s.loadValue);
  return sets.map((week, i) => {
    if (weeks[i].week <= fromWeek) return week;
    const { deload, rules } = weeks[i];
    if (!deload) loads = loads.map((kg) => (kg == null ? null : stepped(kg, stepKg, dir)));
    let n = 0;
    return week.map((s) => {
      if (!isWork(s)) return s;
      const kg = loads[Math.min(n++, loads.length - 1)] ?? null;
      return { ...s, loadValue: kg != null && deload ? deloaded(kg, rules.deloadLoadPct, dir) : kg };
    });
  });
}

export interface WeekEdit {
  week: number;
  sets?: number;
  kg?: number | null;
  repsMin?: number | null;
  repsMax?: number | null;
  rir?: number | null;
}

/** Peso mayor entre los sets de trabajo: el que se muestra y se edita. */
export function topLoad(sets: PlanSet[]): number | null {
  const loads = sets.filter(isWork).flatMap((s) => s.loadValue ?? []);
  return loads.length ? Math.max(...loads) : null;
}

/** Aplica un ajuste a una semana. El peso desplaza todos los sets de trabajo: conserva pirámides y back-offs. */
export function applyEdit(sets: PlanSet[], edit: WeekEdit): PlanSet[] {
  let out = sets;
  if (edit.sets != null) {
    let left = edit.sets;
    out = out.filter((s) => !isWork(s) || left-- > 0);
    const last = out.findLast(isWork) ?? { ...sets[sets.length - 1], setType: 'normal' };
    while (left-- > 0) out = [...out, { ...last }];
  }
  const top = topLoad(out);
  return out.map((s) => {
    if (!isWork(s)) return s;
    const next = { ...s };
    if (edit.kg !== undefined) next.loadValue = edit.kg == null || top == null ? edit.kg : s.loadValue == null ? null : Math.max(0, round(s.loadValue + edit.kg - top));
    if (edit.repsMin !== undefined) next.repsMin = edit.repsMin;
    if (edit.repsMax !== undefined) next.repsMax = edit.repsMax;
    if (edit.rir !== undefined && s.setType === 'normal') next.rir = edit.rir;
    return next;
  });
}

/** Resumen de una semana para la tabla de un ejercicio. */
export function summarize(sets: PlanSet[]) {
  const work = sets.filter(isWork);
  const mins = work.flatMap((s) => s.repsMin ?? []);
  const maxs = work.flatMap((s) => s.repsMax ?? []);
  return {
    sets: work.length,
    kg: topLoad(sets),
    repsMin: mins.length ? Math.min(...mins) : null,
    repsMax: maxs.length ? Math.max(...maxs) : null,
    rir: work.find((s) => s.rir != null)?.rir ?? null,
  };
}

// ---------- Hevy ----------

const NOTE_PREFIX = 'Duty · ';

/** Ejercicios como los recibe `PUT /v1/routines/{id}`. */
export interface HevyExerciseBody {
  exercise_template_id: string;
  superset_id: number | null;
  rest_seconds: number | null;
  pinned_notes: { content: string }[];
  sets: {
    type: string;
    weight_kg: number | null;
    reps: number | null;
    rep_range: { start: number | null; end: number | null } | null;
    distance_meters: number | null;
    duration_seconds: number | null;
    custom_metric: number | null;
  }[];
}

/** Notas del usuario, sin la que añade Duty. */
const userNotes = (e: RawExercise | undefined) => (e?.pinned_notes ?? []).filter((n) => !n.content.startsWith(NOTE_PREFIX)).map(({ content }) => ({ content }));

/** Una rutina leída de Hevy, en el formato de escritura. */
export const bodyFromHevy = (raw: HevyRoutineRaw): HevyExerciseBody[] =>
  (raw.exercises ?? []).map((e) => ({
    exercise_template_id: e.exercise_template_id!,
    superset_id: e.superset_id ?? null,
    rest_seconds: e.rest_seconds ?? null,
    pinned_notes: userNotes(e),
    sets: (e.sets ?? []).map((s) => ({
      type: s.type,
      weight_kg: s.weight_kg ?? null,
      reps: s.reps ?? null,
      rep_range: s.rep_range?.start != null || s.rep_range?.end != null ? { start: s.rep_range.start ?? null, end: s.rep_range.end ?? null } : null,
      distance_meters: s.distance_meters ?? null,
      duration_seconds: s.duration_seconds ?? null,
      custom_metric: s.custom_metric ?? null,
    })),
  }));

export interface PlannedExerciseData {
  hevyTemplateId: string;
  supersetId: number | null;
  restSeconds: number | null;
  sets: PlanSet[];
}

/** Una semana del plan, en el formato de escritura. Hevy no tiene RIR: viaja como nota (RN-27). */
export function bodyFromPlan(week: number, exercises: PlannedExerciseData[], remote: HevyRoutineRaw): HevyExerciseBody[] {
  const pending = [...(remote.exercises ?? [])];
  return exercises.map((e) => {
    // Las notas se toman de lo que hay ahora en Hevy: el usuario pudo cambiarlas. Un ejercicio puede repetirse.
    const at = pending.findIndex((r) => r.exercise_template_id === e.hevyTemplateId);
    const current = at < 0 ? undefined : pending.splice(at, 1)[0];
    const { rir } = summarize(e.sets);
    return {
      exercise_template_id: e.hevyTemplateId,
      superset_id: e.supersetId,
      rest_seconds: e.restSeconds,
      pinned_notes: [...userNotes(current), { content: `${NOTE_PREFIX}Week ${week}${rir == null ? '' : ` · RIR ${rir}`}` }],
      sets: e.sets.map((s) => ({
        type: s.setType,
        weight_kg: s.loadValue,
        reps: s.repsMin === s.repsMax ? s.repsMin : null,
        rep_range: s.repsMin === s.repsMax ? null : { start: s.repsMin, end: s.repsMax },
        distance_meters: s.distanceMeters,
        duration_seconds: s.durationSeconds,
        custom_metric: s.customMetric,
      })),
    };
  });
}

/** ¿Cambió la prescripción? Las notas no cuentan: se conservan siempre. */
export function samePrescription(a: HevyExerciseBody[], b: HevyExerciseBody[]): boolean {
  const key = (list: HevyExerciseBody[]) =>
    JSON.stringify(
      list.map((e) => [e.exercise_template_id, e.superset_id, e.rest_seconds, e.sets.map((s) => [s.type, s.weight_kg, s.reps, s.rep_range?.start, s.rep_range?.end, s.distance_meters, s.duration_seconds, s.custom_metric])]),
    );
  return key(a) === key(b);
}
