import type { CycleProgression, NewMesocycle, PlanEdit, Progression, WeekKind, WeekSummary } from '@/api/programs';

export type Goal = 'strength' | 'muscle' | 'maintenance';

/**
 * Un programa mientras se arma. `general` dice cómo funcionan las semanas (microciclo) y cuántas hay de cada tipo
 * (mesociclo); `own` tiene un lugar por mesociclo, con sus propias reglas o `null` si sigue las generales (macrociclo).
 */
export interface ProgramDraft {
  general: CycleProgression;
  own: (CycleProgression | null)[];
}

export const KINDS: WeekKind[] = ['normal', 'load', 'deload'];
export const KIND_LABEL: Record<WeekKind, string> = { normal: 'Normal', load: 'Load', deload: 'Deload' };
/** Más de 8 semanas no entran con su valor en el gráfico de un mesociclo. */
export const MAX_WEEKS = 8;
export const MAX_MESOCYCLES = 12;

// Puntos de partida editables, no recomendaciones (RN-18). Fuentes y supuestos: docs/05-business-rules.md.
const MUSCLE: CycleProgression = {
  mode: 'reps',
  stepKg: 2.5,
  stepReps: 1,
  stepWeeks: 2,
  mainOnly: true,
  deloadLoadPct: 10,
  cycle: { normal: { weeks: 1, setsPct: 100, rir: 3, pct: 75 }, load: { weeks: 3, setsPct: 120, rir: 1, pct: 80, pctStep: 2.5 }, deload: { weeks: 1, setsPct: 50, rir: 4, pct: 65 } },
};
const { normal, load, deload } = MUSCLE.cycle;
const STRENGTH: CycleProgression = { ...MUSCLE, mode: 'percent', cycle: { normal, load: { ...load, setsPct: 100 }, deload } };
const PEAK: CycleProgression = { ...STRENGTH, cycle: { normal: { ...normal, setsPct: 60, rir: 2, pct: 85 }, load: { ...load, weeks: 2, setsPct: 60, pct: 87.5 }, deload: { ...deload, setsPct: 40 } } };
const MAINTENANCE: CycleProgression = { ...MUSCLE, cycle: { normal: { ...normal, weeks: 4, setsPct: 60, rir: 2 }, load: { ...load, weeks: 0, setsPct: 100 }, deload: { ...deload, setsPct: 40 } } };

/**
 * El programa que propone DUTY. Fuerza termina en un pico (pocos sets y mucho peso) y, antes, alterna
 * mesociclos de más sets con los de más peso; los otros objetivos repiten el mismo mesociclo.
 */
export function planProgram(goal: Goal, mesocycles = 3): ProgramDraft {
  if (goal !== 'strength') return { general: goal === 'muscle' ? MUSCLE : MAINTENANCE, own: Array(mesocycles).fill(null) };
  // Contando desde el final: pico, peso, sets, peso, sets…
  return { general: STRENGTH, own: Array.from({ length: mesocycles }, (_, i) => mesocycles - 1 - i).map((left) => (left === 0 && mesocycles > 1 ? PEAK : left && left % 2 === 0 ? MUSCLE : null)) };
}

/** Cambia la cantidad de mesociclos. Si ninguno se tocó, la propuesta se arma de nuevo; si no, se suman o quitan al final. */
export function resizeProgram(goal: Goal, draft: ProgramDraft, mesocycles: number): ProgramDraft {
  const { own } = draft;
  if (JSON.stringify(own) === JSON.stringify(planProgram(goal, own.length).own)) return { ...draft, own: planProgram(goal, mesocycles).own };
  return { ...draft, own: Array.from({ length: mesocycles }, (_, i) => own[i] ?? null) };
}

export const cycleWeeks = ({ cycle }: CycleProgression) => KINDS.reduce((n, kind) => n + cycle[kind].weeks, 0);
const settings = (draft: ProgramDraft) => draft.own.map((own) => own ?? draft.general);
export const toMesocycles = (draft: ProgramDraft): NewMesocycle[] => settings(draft).map((s, i) => ({ name: `Mesocycle ${i + 1}`, weeks: cycleWeeks(s), progression: s }));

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
export function toPlanEdits(draft: ProgramDraft, edits: DraftEdit[]): PlanEdit[] {
  const places = weekPlaces(draft);
  return edits.map(({ place, ...e }) => ({ ...e, week: weekOf(places, place) })).filter((e) => e.week > 0);
}

/** Separa los cambios cuya semana ya no está en `next`, con los números que esas semanas tenían en `draft`. */
export function splitEdits(draft: ProgramDraft, next: ProgramDraft, edits: DraftEdit[]): { kept: DraftEdit[]; lostWeeks: number[] } {
  const [before, after] = [weekPlaces(draft), weekPlaces(next)];
  const kept = edits.filter((e) => weekOf(after, e.place));
  return { kept, lostWeeks: [...new Set(edits.filter((e) => !kept.includes(e)).map((e) => weekOf(before, e.place)))].sort((a, b) => a - b) };
}

/** Vuelve a la propuesta en una semana, o también en las siguientes. */
export function resetEdits(draft: ProgramDraft, edits: DraftEdit[], target: Pick<DraftEdit, 'routineId' | 'position' | 'place' | 'onward'>): DraftEdit[] {
  const places = weekPlaces(draft);
  const week = weekOf(places, target.place);
  const own = (e: DraftEdit) => e.routineId === target.routineId && e.position === target.position;
  const kept = edits.filter((e) => !own(e) || (target.onward ? weekOf(places, e.place) < week : e.onward || !samePlace(e.place, target.place)));
  // Un cambio anterior que también mueve esta semana sigue valiendo para las otras: acá se anula.
  return kept.some((e) => own(e) && e.onward && weekOf(places, e.place) <= week) ? [...kept, { ...target, reset: true }] : kept;
}

export type EditedField = 'sets' | 'kg' | 'reps' | 'rir';
/** Qué cambió el usuario en una semana de un ejercicio. */
export function editedFields(now: WeekSummary, planned: WeekSummary | undefined): EditedField[] {
  if (!planned) return [];
  // Sumar o quitar sets no cuenta como cambiar las reps.
  const reps = now.setReps.some((r, i) => planned.setReps[i] && (r.min !== planned.setReps[i].min || r.max !== planned.setReps[i].max));
  return [...(['sets', 'kg', 'rir'] as const).filter((f) => now[f] !== planned[f]), ...(reps ? (['reps'] as const) : [])];
}

const reps = (n: number) => `${n} ${n === 1 ? 'rep' : 'reps'}`;

/** `+1 rep in each load week`, `80% of 1RM in load weeks`, `75 to 85% of 1RM`… */
export function describeProgression(p: Pick<Progression, 'mode' | 'stepKg' | 'stepReps'> & Partial<Progression>, weeks: number): string {
  if (p.cycle) {
    const { load } = p.cycle;
    if (p.mode === 'percent') return load.weeks ? `${load.pct}% of 1RM in load weeks` : `${p.cycle.normal.pct}% of 1RM`;
    if (!load.weeks) return 'same weight and reps';
    return p.mode === 'reps' ? `+${reps(p.stepReps)} in each load week` : `+${p.stepKg} kg in load weeks`;
  }
  if (weeks === 1 && p.deload) return `${p.deloadLoadPct}% less weight, ${p.deloadSetsPct}% fewer sets`;
  if (p.mode === 'percent') return p.pctStart === p.pctEnd ? `${p.pctStart}% of 1RM` : `${p.pctStart} to ${p.pctEnd}% of 1RM`;
  if (p.mode === 'reps') return `+${reps(p.stepReps)} each week`;
  return p.mode === 'hold' ? 'same weight' : `weight goes up ${p.stepKg} kg at a time`;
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
