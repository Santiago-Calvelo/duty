import type { HevyRoutineRaw } from '../hevy/routes';

/** Reglas de un mesociclo: generan una propuesta que el usuario ajusta semana a semana (RN-28, RN-31). */
export interface Progression {
  /** Qué sube: el peso cada semana; las reps y cada `stepWeeks` semanas el peso; o el % del 1RM. */
  mode: 'weight' | 'reps' | 'percent';
  /** Kilos que se suman cada vez que sube el peso. */
  stepKg: number;
  /** Modo `reps`: reps que se suman por semana y cada cuántas semanas vuelven al inicio y sube el peso. */
  stepReps: number;
  stepWeeks: number;
  /** Modo `percent`: % del 1RM en la primera y la última semana de carga. */
  pctStart: number;
  pctEnd: number;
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
  /** El peso sube esta semana. */
  raise: boolean;
  /** Semanas de carga desde la última subida de peso (modo `reps`). */
  repStep: number;
  /** % del 1RM; `null` si la semana no va por porcentaje. */
  pct: number | null;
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
      const between = (from: number, to: number) => (deload || loading < 2 ? from : from + ((to - from) * i) / (loading - 1));
      const repStep = rules.mode === 'reps' && !deload ? i % rules.stepWeeks : 0;
      out.push({
        week: out.length + 1,
        block,
        deload,
        rir: Math.round(between(rules.rirStart, rules.rirEnd)),
        raise: out.length > 0 && !deload && rules.mode !== 'percent' && repStep === 0,
        repStep,
        pct: rules.mode === 'percent' && !deload ? round(between(rules.pctStart, rules.pctEnd), 0.5) : null,
        rules,
      });
    }
  });
  return out;
}

// En los ejercicios asistidos el peso es la ayuda: progresar es quitarla.
const direction = (exerciseType: string | null) => (exerciseType === 'bodyweight_assisted_reps' ? -1 : 1);
const deloaded = (kg: number, pct: number, dir: number) => round(kg * (1 - (dir * pct) / 100), 0.5);
const stepped = (kg: number, step: number, dir: number) => Math.max(0, round(kg + dir * step));

/** Lleva el set más pesado a `kg`; los demás se mueven lo mismo, así se conservan pirámides y back-offs. */
function shiftTo(sets: PlanSet[], kg: number): PlanSet[] {
  const top = topLoad(sets);
  return top == null ? sets : sets.map((s) => (isWork(s) && s.loadValue != null ? { ...s, loadValue: Math.max(0, round(s.loadValue + kg - top)) } : s));
}

const percentOf = (oneRepMax: number, pct: number) => round((oneRepMax * pct) / 100, 0.5);

/** El 1RM solo tiene sentido si el peso anotado es toda la carga: ni asistidos, ni lastre, ni tiempo. */
export const usesOneRepMax = (exerciseType: string | null) => exerciseType === 'weight_reps';

/** 1RM estimado con la fórmula de Epley sobre el mejor set de trabajo. Es una referencia: el usuario puede escribir el suyo. */
export function estimateOneRepMax(sets: PlanSet[], exerciseType: string | null): number | null {
  if (!usesOneRepMax(exerciseType)) return null;
  const all = sets.filter(isWork).flatMap((s) => (s.loadValue && s.repsMax ? s.loadValue * (s.repsMax === 1 ? 1 : 1 + s.repsMax / 30) : []));
  return all.length ? round(Math.max(...all), 0.5) : null;
}

/** Baja las reps a las que permite el peso según Epley, dejando `rir` en reserva. Nunca las sube. */
function fitReps(s: PlanSet, oneRepMax: number, rir: number): PlanSet {
  if (!isWork(s) || !s.loadValue) return s;
  // 1e-6: 100 / 75 da 9,999… reps en lugar de 10.
  const most = Math.max(1, Math.floor(30 * (oneRepMax / s.loadValue - 1) + 1e-6) - (s.setType === 'normal' ? rir : 0));
  return { ...s, repsMin: s.repsMin && Math.min(s.repsMin, most), repsMax: s.repsMax && Math.min(s.repsMax, most) };
}

/** Propuesta de sets de un ejercicio para cada semana, a partir de los de la rutina de Hevy. */
export function generate(base: PlanSet[], weeks: WeekRule[], exerciseType: string | null, oneRepMax: number | null): PlanSet[][] {
  const dir = direction(exerciseType);
  const loaded = topLoad(base) != null;
  let current = base; // con las reps de la rutina, o las que permite el % del 1RM
  let grown = 0; // sin peso que subir, las reps ganadas no se devuelven
  return weeks.map(({ deload, rir, raise, repStep, pct, rules }, i) => {
    if (!loaded && rules.mode === 'reps' && !deload && i > 0) grown += rules.stepReps;
    const extra = loaded ? repStep * rules.stepReps : grown;
    const withReps = (s: PlanSet) => (isWork(s) && extra ? { ...s, repsMin: s.repsMin && s.repsMin + extra, repsMax: s.repsMax && s.repsMax + extra } : s);
    const withRir = (s: PlanSet) => ({ ...withReps(s), rir: s.setType === 'normal' && s.durationSeconds == null && s.distanceMeters == null ? rir : null });
    if (deload) {
      let left = Math.ceil(base.filter(isWork).length * (1 - rules.deloadSetsPct / 100));
      return current
        .filter((s) => !isWork(s) || left-- > 0)
        .map((s) => withRir(isWork(s) && s.loadValue != null ? { ...s, loadValue: deloaded(s.loadValue, rules.deloadLoadPct, dir) } : s));
    }
    // El primer peso es el de la rutina, salvo por porcentaje; cada bloque sigue desde la última semana de carga del anterior.
    // Por porcentaje, las reps parten siempre de las de la rutina: una semana más liviana las recupera.
    if (pct != null && oneRepMax != null) current = shiftTo(current, percentOf(oneRepMax, pct)).map((s, n) => fitReps({ ...s, repsMin: base[n].repsMin, repsMax: base[n].repsMax }, oneRepMax, rir));
    else if (raise) current = current.map((s) => (isWork(s) && s.loadValue != null ? { ...s, loadValue: stepped(s.loadValue, rules.stepKg, dir) } : s));
    return current.map(withRir);
  });
}

const workLoads = (sets: PlanSet[]) => sets.filter(isWork).map((s) => s.loadValue);

/** Pone pesos a los sets de trabajo, en orden; si hay más sets que pesos, repite el último. */
function withLoads(sets: PlanSet[], loads: (number | null)[]): PlanSet[] {
  let n = 0;
  return sets.map((s) => (isWork(s) ? { ...s, loadValue: loads[Math.min(n++, loads.length - 1)] ?? null } : s));
}

/** Cambia cuánto sube el peso de un ejercicio desde `fromWeek`; las semanas anteriores (RN-34) y las que van por % no se tocan. */
export function restep(sets: PlanSet[][], weeks: WeekRule[], fromWeek: number, stepKg: number, exerciseType: string | null): PlanSet[][] {
  const dir = direction(exerciseType);
  // Los pesos parten de la última semana de carga hasta `fromWeek` (la semana 1 nunca es de descarga).
  const start = weeks.findLastIndex((w) => w.week <= fromWeek && !w.deload);
  let loads = workLoads(sets[start]);
  return sets.map((week, i) => {
    if (weeks[i].week <= fromWeek) return week;
    const { deload, raise, rules } = weeks[i];
    if (rules.mode === 'percent' && usesOneRepMax(exerciseType)) {
      if (!deload) loads = workLoads(week);
      return week;
    }
    if (raise) loads = loads.map((kg) => (kg == null ? null : stepped(kg, stepKg, dir)));
    return withLoads(week, deload ? loads.map((kg) => (kg == null ? null : deloaded(kg, rules.deloadLoadPct, dir))) : loads);
  });
}

/** Recalcula con otro 1RM los mesociclos por porcentaje desde `fromWeek`. Los demás conservan sus pesos. */
export function repercent(sets: PlanSet[][], weeks: WeekRule[], fromWeek: number, oneRepMax: number): PlanSet[][] {
  let loads: (number | null)[] = [];
  return sets.map((week, i) => {
    const { deload, pct, rules } = weeks[i];
    if (rules.mode !== 'percent') return week;
    if (pct == null) return weeks[i].week < fromWeek ? week : withLoads(week, loads.map((kg) => (kg == null ? null : deloaded(kg, rules.deloadLoadPct, 1))));
    const next = weeks[i].week < fromWeek ? week : shiftTo(week, percentOf(oneRepMax, pct));
    loads = workLoads(next);
    return next;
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
    setReps: work.map((s) => ({ min: s.repsMin, max: s.repsMax })),
    rir: work.find((s) => s.rir != null)?.rir ?? null,
  };
}

/** Sets de trabajo por músculo principal, de mayor a menor. Suman el total: un set no se reparte entre músculos. */
export function setsByMuscle(exercises: { muscle: string | null; sets: { setType: string }[] }[]): { muscle: string; sets: number }[] {
  const count = new Map<string, number>();
  for (const e of exercises) {
    const muscle = e.muscle ?? 'other';
    const n = e.sets.filter(isWork).length;
    if (n) count.set(muscle, (count.get(muscle) ?? 0) + n);
  }
  return [...count].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets || a.muscle.localeCompare(b.muscle));
}

/** Kilos por reps de los sets de trabajo; un rango cuenta por su punto medio. Solo ejercicios donde el peso es toda la carga. */
export function tonnage(exercises: { type: string | null; sets: Pick<PlanSet, 'setType' | 'loadValue' | 'repsMin' | 'repsMax'>[] }[]): number {
  const kg = exercises
    .filter((e) => usesOneRepMax(e.type))
    .flatMap((e) => e.sets.filter(isWork))
    .reduce((sum, s) => sum + (s.loadValue ?? 0) * (((s.repsMin ?? s.repsMax ?? 0) + (s.repsMax ?? s.repsMin ?? 0)) / 2), 0);
  return Math.round(kg);
}

// ---------- Hevy ----------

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
    /** Se omite si no hay rango: Hevy documenta `null`, pero responde 400. */
    rep_range?: { start: number | null; end: number | null };
    distance_meters: number | null;
    duration_seconds: number | null;
    custom_metric: number | null;
  }[];
}

const userNotes = (e: RawExercise | undefined) => (e?.pinned_notes ?? []).map(({ content }) => ({ content }));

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
      ...((s.rep_range?.start != null || s.rep_range?.end != null) && { rep_range: { start: s.rep_range.start ?? null, end: s.rep_range.end ?? null } }),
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

/** Una semana del plan, en el formato de escritura. El RIR se queda en DUTY: Hevy no lo tiene (RN-27). */
export function bodyFromPlan(exercises: PlannedExerciseData[], remote: HevyRoutineRaw): HevyExerciseBody[] {
  const pending = [...(remote.exercises ?? [])];
  return exercises.map((e) => {
    // Las notas se toman de lo que hay ahora en Hevy: el usuario pudo cambiarlas. Un ejercicio puede repetirse.
    const at = pending.findIndex((r) => r.exercise_template_id === e.hevyTemplateId);
    const current = at < 0 ? undefined : pending.splice(at, 1)[0];
    return {
      exercise_template_id: e.hevyTemplateId,
      superset_id: e.supersetId,
      rest_seconds: e.restSeconds,
      pinned_notes: userNotes(current),
      sets: e.sets.map((s) => ({
        type: s.setType,
        weight_kg: s.loadValue,
        reps: s.repsMin === s.repsMax ? s.repsMin : null,
        ...(s.repsMin !== s.repsMax && { rep_range: { start: s.repsMin, end: s.repsMax } }),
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
