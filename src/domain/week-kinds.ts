import type { ClimbUnit, KindSets, SetTarget, WeekKind } from '@/api/programs';

import type { DraftEdit, WeekPlace } from './planner.ts';
import { formatClock } from './format.ts';
import { formatReps, parseNumber, parseReps } from './program.ts';
import { weightUnit } from './units.ts';

/** Una semana de un ejercicio, set por set. */
export interface KindWeek {
  week: number;
  block: number;
  kind: WeekKind;
  targets: SetTarget[];
  /** Qué sube de una semana de carga a la otra. */
  climb: ClimbUnit | null;
}

export const isWork = (s: SetTarget) => s.setType !== 'warmup';
const work = (sets: SetTarget[]) => sets.filter(isWork);
export function topKg(sets: SetTarget[]): number | null {
  const loads = work(sets).flatMap((s) => s.kg ?? []);
  return loads.length ? Math.max(...loads) : null;
}
export function lowReps(sets: SetTarget[]): number | null {
  const reps = work(sets).flatMap((s) => s.repsMin ?? s.repsMax ?? []);
  return reps.length ? Math.min(...reps) : null;
}
export const sameTargets = (a: SetTarget[], b: SetTarget[]) => JSON.stringify(a) === JSON.stringify(b);

// ---------- Celdas ----------

export type SetField = 'kg' | 'reps' | 'time' | 'meters' | 'rir';

const FIELDS: Record<string, SetField[]> = {
  weight_reps: ['kg', 'reps', 'rir'],
  bodyweight_reps: ['kg', 'reps', 'rir'],
  bodyweight_assisted_reps: ['kg', 'reps', 'rir'],
  reps_only: ['reps', 'rir'],
  duration: ['time'],
  weight_duration: ['kg', 'time'],
  distance_duration: ['meters', 'time'],
  short_distance_weight: ['kg', 'meters'],
};

/** Lo que se escribe en cada set, según el tipo de ejercicio de Hevy. Con un tipo que no se conoce, nada: los sets quedan como vienen. */
export const setFields = (type: string | null): SetField[] => FIELDS[type ?? ''] ?? [];

/** El RIR es de los sets normales. */
export const hasField = (s: SetTarget, field: SetField) => field !== 'rir' || s.setType === 'normal';

export function fieldText(s: SetTarget, field: SetField): string {
  if (field === 'reps') return formatReps(s.repsMin, s.repsMax);
  if (field === 'time') return s.durationSeconds == null ? '' : formatClock(s.durationSeconds);
  const n = { kg: s.kg, meters: s.distanceMeters, rir: s.rir }[field];
  return n == null ? '' : String(n);
}

/** El set con lo escrito; `undefined` si no vale. Peso y RIR pueden quedar vacíos. */
export function withField(s: SetTarget, field: SetField, text: string): SetTarget | undefined {
  if (field === 'reps') {
    const reps = parseReps(text);
    return reps && reps.min >= 1 && reps.max <= 500 ? { ...s, repsMin: reps.min, repsMax: reps.max } : undefined;
  }
  if (field === 'time') {
    const m = /^\s*(?:(?:(\d+):)?(\d+):)?(\d+)\s*$/.exec(text);
    const seconds = m && Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3]);
    return seconds && seconds <= 86_400 ? { ...s, durationSeconds: seconds } : undefined;
  }
  const n = parseNumber(text);
  if (n === undefined) return undefined;
  if (field === 'kg') return n == null || n <= 1000 ? { ...s, kg: n } : undefined;
  if (field === 'rir') return n == null || n <= 10 ? { ...s, rir: n } : undefined;
  // Hevy pide metros enteros.
  return n && Number.isInteger(n) ? { ...s, distanceMeters: n } : undefined;
}

export const MAX_SETS = 20;
/** Repite el último set de trabajo. */
export function addSet(sets: SetTarget[]): SetTarget[] {
  const last = sets.findLastIndex(isWork);
  return [...sets.slice(0, last + 1), { ...sets[last] }, ...sets.slice(last + 1)];
}
export const removeSet = (sets: SetTarget[]) => sets.filter((_, i) => i !== sets.findLastIndex(isWork));

// ---------- Semanas de carga ----------

/** Lo que sube cada semana de carga; `null` si no es siempre lo mismo. */
export function climbStep(weeks: KindWeek[], unit: ClimbUnit, oneRepMax: number | null, assisted: boolean): number | null {
  const values = weeks.map((w) => (unit === 'reps' ? lowReps(w.targets) : topKg(w.targets)));
  if (values.length < 2 || values.some((v) => v == null)) return null;
  const all = values as number[];
  // Los pesos van redondeados al disco: el % sale del recorrido entero.
  if (unit === 'pct') return oneRepMax ? Math.round(((all[all.length - 1] - all[0]) / (all.length - 1) / oneRepMax) * 200) / 2 : null;
  const steps = all.slice(1).map((v, i) => Math.round((v - all[i]) * 100) / 100);
  // Con el mismo peso, el plan puede estar subiendo reps hasta que el salto sea realista.
  if (unit === 'kg' && steps[0] === 0 && new Set(weeks.map((w) => lowReps(w.targets))).size > 1) return null;
  return steps.every((s) => s === steps[0]) ? steps[0] * (assisted && unit === 'kg' ? -1 : 1) : null;
}

// ---------- Cambios ----------

/** El lugar de una semana en su mesociclo. Por número, porque puede llegar una copia con otros sets. */
export const placeOf = (weeks: KindWeek[], w: KindWeek): WeekPlace => ({ block: w.block, kind: w.kind, nth: weeks.filter((o) => o.block === w.block && o.kind === w.kind).findIndex((o) => o.week === w.week) });
const samePlace = (a: WeekPlace, b: WeekPlace) => a.block === b.block && a.kind === b.kind && a.nth === b.nth;
type Own = Pick<DraftEdit, 'routineId' | 'position'>;
const sameExercise = (a: Own, b: Own) => a.routineId === b.routineId && a.position === b.position;

/** Dónde está el cambio de ese lugar, si ninguno posterior lo pisa. Los de otro tipo de semana no lo tocan. */
function pendingAt(edits: DraftEdit[], own: Own, place: WeekPlace): number {
  const at = edits.findLastIndex((e) => sameExercise(e, own) && (!e.kind || e.place.kind === place.kind));
  return edits[at]?.kind && samePlace(edits[at].place, place) ? at : -1;
}

/** Los sets que se están escribiendo en ese lugar, aunque el servidor todavía no haya devuelto el plan. */
export const pendingKind = (edits: DraftEdit[], own: Own, place: WeekPlace): KindSets | undefined => edits[pendingAt(edits, own, place)]?.kind;

/** Suma un cambio de tipo de semana. Si ya hay uno de ese lugar, lo reemplaza y conserva su salto. */
export function putKind(edits: DraftEdit[], next: DraftEdit & { kind: KindSets }): DraftEdit[] {
  const at = pendingAt(edits, next, next.place);
  if (at < 0) return [...edits, next];
  const step = next.kind.step ?? edits[at].kind!.step;
  return edits.map((e, i) => (i === at ? { ...next, kind: { sets: next.kind.sets, ...(step && { step }) } } : e));
}

/** Si lo cambiado en un mesociclo va también a los que siguen; `undefined` si no se cambió nada. */
export const kindOnward = (edits: DraftEdit[], own: Own, block: number) => edits.findLast((e) => e.kind && sameExercise(e, own) && e.place.block === block)?.onward;
export const setKindOnward = (edits: DraftEdit[], own: Own, block: number, onward: boolean) => edits.map((e) => (e.kind && sameExercise(e, own) && e.place.block === block ? { ...e, onward } : e));

/** Lleva el set de trabajo más pesado a `kg`; los demás se mueven lo mismo. */
const shiftKg = (sets: SetTarget[], kg: number) => {
  const by = kg - topKg(sets)!;
  return sets.map((s) => (isWork(s) && s.kg != null ? { ...s, kg: Math.max(0, Math.round((s.kg + by) * 100) / 100) } : s));
};

export interface KindWarning {
  title: string;
  detail: string;
  fix: { label: string; week: KindWeek; sets: SetTarget[] };
}

/** Un mesociclo con las semanas al revés: carga más liviana que la normal, o descarga más pesada. Solo mira las que se pueden cambiar. */
export function kindWarning(weeks: KindWeek[], planned: KindWeek[], from: number, step: number, assisted: boolean): KindWarning | null {
  const first = (kind: WeekKind) => weeks.find((w) => w.kind === kind && w.week >= from);
  const normal = topKg((first('normal') ?? weeks.findLast((w) => w.kind === 'normal'))?.targets ?? []);
  if (normal == null) return null;
  const harder = (a: number, b: number) => (assisted ? a < b : a > b); // en asistidos, más kilos es más ayuda
  const unit = weightUnit();
  const load = first('load');
  const loadKg = load && topKg(load.targets);
  if (load && loadKg != null && harder(normal, loadKg)) {
    const kg = Math.max(0, Math.round((normal + (load.climb === 'kg' ? step : 0) * (assisted ? -1 : 1)) * 100) / 100);
    return { title: 'Load is easier than Normal', detail: `Normal is ${normal} ${unit} and Load starts at ${loadKg} ${unit}.`, fix: { label: `Start Load at ${kg} ${unit}`, week: load, sets: shiftKg(load.targets, kg) } };
  }
  const deload = first('deload');
  const deloadKg = deload && topKg(deload.targets);
  if (deload && deloadKg != null && harder(deloadKg, normal)) {
    const was = planned.find((w) => w.week === deload.week)?.targets ?? [];
    const own = topKg(was);
    const fits = own != null && !harder(own, normal);
    const kg = fits ? own : normal;
    // Vuelven a lo planificado solo los sets que se pasaron: moverlos todos dejaría livianos a los demás.
    const lighter = deload.targets.map((s, i) => {
      const most = (was[i] && isWork(was[i]) ? was[i].kg : null) ?? kg;
      return isWork(s) && s.kg != null && harder(s.kg, most) ? { ...s, kg: most } : s;
    });
    return { title: 'Deload is harder than Normal', detail: `Normal is ${normal} ${unit} and Deload is ${deloadKg} ${unit}.`, fix: { label: `Use ${kg} ${unit} in Deload`, week: deload, sets: fits ? lighter : shiftKg(deload.targets, kg) } };
  }
  return null;
}
