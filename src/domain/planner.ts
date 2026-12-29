import type { CycleProgression, NewMesocycle, PlanEdit, Progression, WeekKind, WeekSummary } from '@/api/programs';

import { formatSetReps, lowestReps, moveReps, prescription } from './program.ts';
import { defaultStep, weightUnit } from './units.ts';

export type Goal = 'strength' | 'muscle' | 'maintenance';

/**
 * Un programa mientras se arma. `general` dice cómo funcionan las semanas (microciclo) y cuántas hay de cada tipo
 * (mesociclo); `own` tiene un lugar por mesociclo, con sus propias reglas o `null` si sigue las generales (macrociclo).
 */
export interface ProgramDraft {
  general: CycleProgression;
  own: (CycleProgression | null)[];
  /** Qué hacen los complementarios en una semana de carga, en todo el programa. */
  accessories?: 'same' | 'reps';
}

export const KINDS: WeekKind[] = ['normal', 'load', 'deload'];
export const KIND_LABEL: Record<WeekKind, string> = { normal: 'Normal', load: 'Load', deload: 'Deload' };
/** Más de 8 semanas no entran con su valor en el gráfico de un mesociclo. */
export const MAX_WEEKS = 8;
export const MAX_MESOCYCLES = 12;
/** Sets que un tipo de semana puede sumar o quitar a los de la rutina. */
export const MAX_SETS_CHANGE = 10;

// Puntos de partida editables, no recomendaciones (RN-18). Fuentes y supuestos: docs/05-business-rules.md.
const MUSCLE: CycleProgression = {
  mode: 'reps',
  stepKg: 1,
  stepReps: 1,
  stepWeeks: 2,
  mainOnly: true,
  deloadLoadPct: 10,
  cycle: { normal: { weeks: 1, sets: 0, rir: 3, pct: 75 }, load: { weeks: 3, sets: 1, rir: 1, pct: 80, pctStep: 2.5, reps: 1 }, deload: { weeks: 1, sets: -2, rir: 4, pct: 65, reps: -2 } },
};

/** El múltiplo de los pesos para un salto: la misma regla que `plate` del backend. */
export function plate(step: number): number {
  const big = weightUnit() === 'lbs' ? 5 : 2.5;
  return step % big === 0 ? big : step % (big / 2) === 0 ? big / 2 : 1;
}

/** Otra cosa que sube en las semanas de carga, con las reps y los sets que le tocan: los extra son solo para `reps`. */
export function withMode(p: CycleProgression, mode: CycleProgression['mode']): CycleProgression {
  if (mode === p.mode) return p;
  const { normal, load, deload } = p.cycle;
  const sets = mode === 'reps' ? Math.min(MAX_SETS_CHANGE, normal.sets + 1) : normal.sets;
  const next = (pctStep: number): CycleProgression => ({ ...p, mode, cycle: { normal, load: { ...load, sets, pctStep, reps: { reps: 1, weight: -1, percent: 0 }[mode] }, deload: { ...deload, reps: mode === 'reps' ? -2 : 0 } } });
  let { pctStep } = load;
  // Con muchas semanas de carga, la última podría pedir un % sin reps posibles.
  while (pctStep > 0 && rulesProblem(next(pctStep))) pctStep -= 0.5;
  return next(pctStep);
}

/** Las reps posibles con un % del 1RM y un RIR (fórmula de Epley, la misma del backend). Sin lugar para ninguna, da 0 o menos. */
export const maxReps = (pct: number, rir: number) => Math.max(1, Math.floor(30 * (100 / pct - 1) + 1e-6)) - rir;

/** Por qué unas reglas no tienen sentido juntas; `null` si están bien. */
export function rulesProblem({ mode, cycle }: CycleProgression): string | null {
  const { normal, load, deload } = cycle;
  if (load.rir > normal.rir) return 'A load week is never easier than a normal one.';
  if (deload.rir < normal.rir || deload.sets > normal.sets) return 'A deload is never harder than a normal week.';
  if ((deload.reps ?? 0) > 0) return 'A deload never adds reps.';
  if (mode === 'reps') return null;
  if (load.sets > normal.sets) return 'Extra sets only go with Reps, where the weight stays the same.';
  if (mode === 'weight') return (load.reps ?? 0) > 0 ? 'With more weight, the reps never go up.' : null;
  if (deload.pct > normal.pct || normal.pct > load.pct) return 'From lighter to heavier: deload, normal, load.';
  for (const [pct, rir] of [[normal.pct, normal.rir], [load.pct + load.pctStep * Math.max(0, load.weeks - 1), load.rir], [deload.pct, deload.rir]]) {
    if (pct > 100) return 'The last load week would go over 100% of 1RM.';
    if (maxReps(pct, rir) < 1) return `At ${pct}% there are no reps left with RIR ${rir}. The highest RIR that fits is ${maxReps(pct, 0) - 1}.`;
  }
  return null;
}
const { normal, load, deload } = MUSCLE.cycle;
const STRENGTH = withMode(MUSCLE, 'percent');
const PEAK: CycleProgression = { ...STRENGTH, cycle: { normal: { ...normal, sets: -1, rir: 2, pct: 85 }, load: { ...STRENGTH.cycle.load, weeks: 2, sets: -1, pct: 87.5 }, deload: STRENGTH.cycle.deload } };
const MAINTENANCE: CycleProgression = { ...MUSCLE, cycle: { normal: { ...normal, weeks: 4, sets: -1, rir: 2 }, load: { ...load, weeks: 0, sets: 0 }, deload } };

/**
 * El programa que propone DUTY. Fuerza termina en un pico (pocos sets y mucho peso) y, antes, alterna
 * mesociclos de más sets con los de más peso; los otros objetivos repiten el mismo mesociclo.
 */
export function planProgram(goal: Goal, mesocycles = 3): ProgramDraft {
  const own = (p: CycleProgression) => ({ ...p, stepKg: defaultStep() });
  if (goal !== 'strength') return { general: own(goal === 'muscle' ? MUSCLE : MAINTENANCE), own: Array(mesocycles).fill(null) };
  // Contando desde el final: pico, peso, sets, peso, sets…
  return { general: own(STRENGTH), own: Array.from({ length: mesocycles }, (_, i) => mesocycles - 1 - i).map((left) => (left === 0 && mesocycles > 1 ? own(PEAK) : left && left % 2 === 0 ? own(MUSCLE) : null)) };
}

/** Cambia la cantidad de mesociclos. Si ninguno se tocó, la propuesta se arma de nuevo; si no, se suman o quitan al final. */
export function resizeProgram(goal: Goal, draft: ProgramDraft, mesocycles: number): ProgramDraft {
  const { own } = draft;
  if (JSON.stringify(own) === JSON.stringify(planProgram(goal, own.length).own)) return { ...draft, own: planProgram(goal, mesocycles).own };
  return { ...draft, own: Array.from({ length: mesocycles }, (_, i) => own[i] ?? null) };
}

export const cycleWeeks = ({ cycle }: CycleProgression) => KINDS.reduce((n, kind) => n + cycle[kind].weeks, 0);
const settings = (draft: ProgramDraft) => draft.own.map((own) => own ?? draft.general);
export const toMesocycles = (draft: ProgramDraft): NewMesocycle[] => settings(draft).map((s, i) => ({ name: `Mesocycle ${i + 1}`, weeks: cycleWeeks(s), progression: { ...s, cycle: { ...s.cycle, accessories: draft.accessories ?? 'same' } } }));

/** Una semana por su lugar y no por su número: al agregar o quitar semanas antes, sigue siendo la misma. */
export interface WeekPlace {
  block: number;
  kind: WeekKind;
  /** Desde 0, entre las de su tipo en el mesociclo. */
  nth: number;
}
/** El lugar de cada semana del programa, en orden. */
export const weekPlaces = (draft: ProgramDraft): WeekPlace[] => settings(draft).flatMap((s, block) => KINDS.flatMap((kind) => Array.from({ length: s.cycle[kind].weeks }, (_, nth) => ({ block, kind, nth }))));

/** Un cambio a mano, atado al lugar de su semana. */
export type DraftEdit = Omit<PlanEdit, 'week'> & { place: WeekPlace };
const samePlace = (a: WeekPlace, b: WeekPlace) => a.block === b.block && a.kind === b.kind && a.nth === b.nth;
const weekOf = (places: WeekPlace[], place: WeekPlace) => places.findIndex((p) => samePlace(p, place)) + 1;

/** Los cambios con el número de semana que les toca ahora. */
export const toPlanEdits = (draft: ProgramDraft, edits: DraftEdit[]): PlanEdit[] => numberEdits(weekPlaces(draft), edits);
export function numberEdits(places: WeekPlace[], edits: DraftEdit[]): PlanEdit[] {
  return edits.map(({ place, ...e }) => ({ ...e, week: weekOf(places, place) })).filter((e) => e.week > 0);
}

/** Separa los cambios cuya semana ya no está en `next`, con los números que esas semanas tenían en `draft`. */
export function splitEdits(draft: ProgramDraft, next: ProgramDraft, edits: DraftEdit[]): { kept: DraftEdit[]; lostWeeks: number[] } {
  const [before, after] = [weekPlaces(draft), weekPlaces(next)];
  const kept = edits.filter((e) => weekOf(after, e.place));
  return { kept, lostWeeks: [...new Set(edits.filter((e) => !kept.includes(e)).map((e) => weekOf(before, e.place)))].sort((a, b) => a - b) };
}

type Target = Pick<DraftEdit, 'routineId' | 'position' | 'place'>;
/** Un cambio de solo esa semana: todavía se puede pasar a las siguientes. */
export const isOnlyThatWeek = (e: DraftEdit, t: Target) => !e.onward && !e.reset && !e.kind && e.routineId === t.routineId && e.position === t.position && samePlace(e.place, t.place);
export const spreadEdits = (edits: DraftEdit[], target: Target) => edits.map((e) => (isOnlyThatWeek(e, target) ? { ...e, onward: true } : e));

/** Vuelve a la propuesta en una semana, o también en las siguientes. */
export function resetEdits(draft: ProgramDraft, edits: DraftEdit[], target: Pick<DraftEdit, 'routineId' | 'position' | 'place' | 'onward'>): DraftEdit[] {
  const places = weekPlaces(draft);
  const week = weekOf(places, target.place);
  const own = (e: DraftEdit) => e.routineId === target.routineId && e.position === target.position;
  // Un cambio de tipo de semana también mueve las otras de ese tipo.
  const moves = (e: DraftEdit) => weekOf(places, e.place) <= week && (e.onward || (e.kind != null && e.place.block === target.place.block && e.place.kind === target.place.kind));
  const kept = edits.filter((e) => !own(e) || (target.onward ? weekOf(places, e.place) < week : e.onward || e.kind != null || !samePlace(e.place, target.place)));
  // Un cambio anterior que también mueve esta semana sigue valiendo para las otras: acá se anula.
  return kept.some((e) => own(e) && moves(e)) ? [...kept, { ...target, reset: true }] : kept;
}

export type EditedField = 'sets' | 'kg' | 'reps' | 'rir';
/** Qué cambió el usuario en una semana de un ejercicio. */
export function editedFields(now: WeekSummary, planned: WeekSummary | undefined): EditedField[] {
  if (!planned) return [];
  // Sumar o quitar sets no cuenta como cambiar las reps.
  const reps = now.setReps.some((r, i) => planned.setReps[i] && (r.min !== planned.setReps[i].min || r.max !== planned.setReps[i].max));
  return [...(['sets', 'kg', 'rir'] as const).filter((f) => now[f] !== planned[f]), ...(reps ? (['reps'] as const) : [])];
}

export interface WeekWarning {
  title: string;
  detail: string;
  fix: { label: string } & Partial<Pick<WeekSummary, 'sets' | 'kg' | 'rir'>> & { /** Las más bajas. */ reps?: number };
}

/**
 * Lo que no cierra de una semana escrita a mano, con su arreglo. `weeks`: cómo queda hoy cada semana del ejercicio;
 * `next`: lo que se está por guardar en `index`. Solo mira lo que el usuario cambia.
 */
export function weekWarning(weeks: WeekSummary[], places: WeekPlace[], index: number, next: WeekSummary, planned: WeekSummary, type: string | null): WeekWarning | null {
  const now = weeks[index];
  const { block, kind } = places[index];
  const assisted = type === 'bodyweight_assisted_reps'; // en asistidos, más kilos es más ayuda
  const harder = (a: WeekSummary, b: WeekSummary) => a.kg != null && b.kg != null && (assisted ? a.kg < b.kg : a.kg > b.kg);
  const more = assisted ? 'Less help' : 'More weight';
  const reps = lowestReps(next);
  const [kgMoved, repsMoved, setsMoved, rirMoved] = [next.kg !== now.kg, reps !== lowestReps(now), next.sets !== now.sets, next.rir !== now.rir];
  const text = (w: WeekSummary) => `${prescription(w)}${w.rir == null ? '' : `, RIR ${w.rir}`}`;

  const normal = places.findIndex((p) => p.block === block && p.kind === 'normal');
  if (normal >= 0 && normal !== index) {
    const ref = weeks[normal];
    const detail = `Week ${normal + 1}, a normal one, is ${text(ref)}.`;
    if (kind === 'load' && rirMoved && next.rir != null && ref.rir != null && next.rir > ref.rir) return { title: `Easier than week ${normal + 1}`, detail, fix: { label: `Use RIR ${ref.rir}`, rir: ref.rir } };
    if (kind === 'deload') {
      const title = (what: string) => `A deload with ${what} than week ${normal + 1}`;
      if (kgMoved && harder(next, ref)) {
        const kg = harder(planned, ref) ? ref.kg : planned.kg;
        return { title: title(more.toLowerCase()), detail, fix: { label: `Use ${kg} ${weightUnit()}`, kg } };
      }
      if (setsMoved && next.sets > ref.sets) {
        const sets = Math.min(planned.sets, ref.sets);
        return { title: title('more sets'), detail, fix: { label: `Use ${sets} ${sets === 1 ? 'set' : 'sets'}`, sets } };
      }
      if (rirMoved && next.rir != null && ref.rir != null && next.rir < ref.rir) {
        const rir = Math.max(planned.rir ?? 0, ref.rir);
        return { title: title('less RIR'), detail, fix: { label: `Use RIR ${rir}`, rir } };
      }
    }
  }
  if (kind === 'deload') return null;

  const before = places.findLastIndex((p, i) => i < index && p.kind !== 'deload');
  if (before < 0 || !harder(next, weeks[before])) return null;
  const last = weeks[before];
  const detail = `Week ${before + 1} is ${text(last)}.`;
  const lowest = lowestReps(last);
  if ((kgMoved || repsMoved) && reps != null && lowest != null && reps > lowest) {
    return { title: `${more} and more reps than week ${before + 1}`, detail, fix: { label: `Use ${formatSetReps(moveReps(next.setReps, lowest - reps))} reps`, reps: lowest } };
  }
  if ((kgMoved || setsMoved) && next.sets > last.sets) return { title: `${more} and more sets than week ${before + 1}`, detail, fix: { label: `Use ${last.sets} ${last.sets === 1 ? 'set' : 'sets'}`, sets: last.sets } };
  return null;
}

const reps = (n: number) => `${n} ${n === 1 ? 'rep' : 'reps'}`;
/** Un cambio, con su signo: `+1`, `−2`. */
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** `+1 rep in each load week`, `80% of 1RM in load weeks`, `75 to 85% of 1RM`… */
export function describeProgression(p: Pick<Progression, 'mode' | 'stepKg' | 'stepReps'> & Partial<Progression>, weeks: number): string {
  if (p.cycle) {
    const { load } = p.cycle;
    if (p.mode === 'percent') return load.weeks ? `${load.pct}% of 1RM in load weeks` : `${p.cycle.normal.pct}% of 1RM`;
    if (!load.weeks) return 'same weight and reps';
    // Los programas anteriores no guardan las reps de la semana de carga.
    const added = load.reps ?? p.stepReps;
    if (p.mode === 'reps' && !added) return 'same weight and reps';
    return p.mode === 'reps' ? `${signed(added)} ${Math.abs(added) === 1 ? 'rep' : 'reps'} in each load week` : `+${p.stepKg} ${weightUnit()} in load weeks`;
  }
  if (weeks === 1 && p.deload) return `${p.deloadLoadPct}% less weight, ${p.deloadSetsPct}% fewer sets`;
  if (p.mode === 'percent') return p.pctStart === p.pctEnd ? `${p.pctStart}% of 1RM` : `${p.pctStart} to ${p.pctEnd}% of 1RM`;
  if (p.mode === 'reps') return `+${reps(p.stepReps)} each week`;
  return p.mode === 'hold' ? 'same weight' : `weight goes up ${p.stepKg} ${weightUnit()} at a time`;
}

// ---------- Días ----------

export interface PlannableRoutine {
  id: string;
  title: string;
  muscles: { muscle: string; sets: number }[];
}
/** Días (1 = lunes) de cada rutina. */
export type WeekDays = Record<string, number[]>;

// Días de entrenamiento según cuántas rutinas hay; con menos de cuatro, se repiten para llegar a dos veces por músculo.
const DAYS: Record<number, number[]> = { 1: [1, 3, 5], 2: [1, 2, 4, 5], 3: [1, 2, 3, 4, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] };
const UNTRACKED = ['cardio', 'full_body', 'other'];
const musclesOf = (r: PlannableRoutine) => r.muscles.map((m) => m.muscle).filter((m) => !UNTRACKED.includes(m));

function permutations<T>(items: T[]): T[][] {
  return items.length < 2 ? [items] : items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [x, ...rest]));
}

/** Músculos que entrenan un solo día de la semana, del que más sets tiene al que menos. */
export function trainedOnce(routines: PlannableRoutine[], days: WeekDays): string[] {
  const seen = new Map<string, { days: Set<number>; sets: number }>();
  for (const r of routines) {
    for (const { muscle, sets } of r.muscles) {
      if (UNTRACKED.includes(muscle) || !days[r.id]?.length) continue;
      const m = seen.get(muscle) ?? { days: new Set<number>(), sets: 0 };
      days[r.id].forEach((d) => m.days.add(d));
      m.sets += sets;
      seen.set(muscle, m);
    }
  }
  return [...seen].filter(([, m]) => m.days.size === 1).sort(([, a], [, b]) => b.sets - a.sets).map(([muscle]) => muscle);
}

/** Músculos que se repiten en días seguidos, también de domingo a lunes. */
function overlap(routines: PlannableRoutine[], days: WeekDays): number {
  const byDay = Array.from({ length: 7 }, (_, i) => new Set(routines.filter((r) => days[r.id]?.includes(i + 1)).flatMap(musclesOf)));
  return byDay.reduce((n, today, i) => n + [...today].filter((m) => byDay[(i + 1) % 7].has(m)).length, 0);
}

/** Reparte las rutinas en la semana: primero, que cada músculo entrene dos veces; después, que no se repita en días seguidos. */
export function arrangeWeek(routines: PlannableRoutine[]): WeekDays {
  if (!routines.length) return {};
  const slots = DAYS[Math.min(routines.length, 7)];
  const place = (order: PlannableRoutine[]) => {
    const days: WeekDays = {};
    for (let i = 0; i < Math.max(slots.length, order.length); i++) (days[order[i % order.length].id] ??= []).push(slots[i % slots.length]);
    return days;
  };
  // Con más de siete, algunos días llevan dos rutinas y se respeta el orden elegido: probar todos sería lento.
  const options = routines.length > 7 ? [place(routines)] : permutations(routines).map(place);
  const cost = (d: WeekDays) => trainedOnce(routines, d).length * 100 + overlap(routines, d);
  return options.map((days) => ({ days, cost: cost(days) })).reduce((best, o) => (o.cost < best.cost ? o : best)).days;
}

/** La rutina y el día libre que más músculos pasan a entrenar dos veces. `null`: no hay día libre o nada mejora. */
export function suggestDay(routines: PlannableRoutine[], days: WeekDays): { routine: PlannableRoutine; day: number } | null {
  const once = trainedOnce(routines, days).length;
  const used = new Set(Object.values(days).flat());
  let best: { routine: PlannableRoutine; day: number; cost: number } | null = null;
  for (const routine of routines) {
    if (!days[routine.id]?.length) continue;
    for (let day = 1; day <= 7; day++) {
      if (used.has(day)) continue;
      const next = { ...days, [routine.id]: [...days[routine.id], day] };
      const left = trainedOnce(routines, next).length;
      const cost = left * 100 + overlap(routines, next);
      if (left < once && (!best || cost < best.cost)) best = { routine, day, cost };
    }
  }
  return best;
}
