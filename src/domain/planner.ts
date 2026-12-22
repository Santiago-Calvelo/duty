import type { NewMesocycle, Progression } from '@/api/programs';

/** Qué se planifica: una semana, un bloque o varios bloques en orden. */
export type PlanLevel = 'micro' | 'meso' | 'macro';
export type Goal = 'strength' | 'muscle' | 'maintenance';
export type Effort = 'hard' | 'normal' | 'deload';

/** Un mesociclo propuesto y por qué está ahí. */
export interface PlannedBlock extends NewMesocycle {
  why: string;
}

export const LENGTHS = { meso: { min: 4, max: 8, initial: 6 }, macro: { min: 10, max: 52, initial: 14 } } as const;

// Puntos de partida editables, no recomendaciones (RN-18). Fuentes y supuestos: docs/05-business-rules.md.
const BASE: Progression = { mode: 'reps', stepKg: 2.5, stepReps: 1, stepWeeks: 2, pctStart: 75, pctEnd: 85, mainOnly: false, setsStartPct: 100, setsEndPct: 100, rirStart: 3, rirEnd: 1, deload: true, deloadLoadPct: 10, deloadSetsPct: 50 };

const accumulation = (weeks: number, setsStartPct = 100, why = 'More sets, to prepare for heavy weights'): PlannedBlock => ({ name: 'Accumulation', weeks, why, progression: { ...BASE, setsStartPct, setsEndPct: setsStartPct + 20 } });
const strength = (weeks: number): PlannedBlock => ({ name: 'Strength', weeks, why: 'Fewer reps, heavier weights', progression: { ...BASE, mode: 'percent', mainOnly: true } });
const peak = (weeks: number): PlannedBlock => ({ name: 'Peak', weeks, why: '40% fewer sets, to arrive rested', progression: { ...BASE, mode: 'percent', mainOnly: true, pctStart: 85, pctEnd: 92, setsStartPct: 60, setsEndPct: 60, rirStart: 2 } });
const maintenance = (weeks: number): PlannedBlock => ({ name: 'Maintenance', weeks, why: '40% fewer sets, enough to keep your level', progression: { ...BASE, mode: 'hold', setsStartPct: 60, setsEndPct: 60, rirStart: 2, rirEnd: 2 } });

/** `total` semanas en `count` bloques lo más parejos posible; los primeros llevan las que sobran. */
const split = (total: number, count: number) => Array.from({ length: count }, (_, i) => Math.floor(total / count) + (i < total % count ? 1 : 0));

/** `Strength 1`, `Strength 2`… cuando un nombre se repite. */
function numbered(blocks: PlannedBlock[]): PlannedBlock[] {
  const seen: Record<string, number> = {};
  return blocks.map((b) => {
    seen[b.name] = (seen[b.name] ?? 0) + 1;
    return blocks.filter((x) => x.name === b.name).length > 1 ? { ...b, name: `${b.name} ${seen[b.name]}` } : b;
  });
}

/** Microciclo: una semana con las rutinas como están, o de descarga. */
export function planMicrocycle(effort: Effort): PlannedBlock[] {
  const rir = effort === 'hard' ? 1 : effort === 'normal' ? 2 : 3;
  const name = { hard: 'Hard week', normal: 'Normal week', deload: 'Deload week' }[effort];
  const why = effort === 'deload' ? 'Less work, to recover' : 'Your routines as they are';
  return [{ name, weeks: 1, why, progression: { ...BASE, mode: 'hold', rirStart: rir, rirEnd: rir, deload: effort === 'deload' } }];
}

/** Mesociclo: un bloque con un objetivo, algo más exigente cada semana y con descarga al final. */
export function planMesocycle(goal: Goal, weeks: number): PlannedBlock[] {
  if (goal === 'strength') return [strength(weeks)];
  return [goal === 'maintenance' ? maintenance(weeks) : { ...accumulation(weeks, 100, 'More sets and reps each week'), name: 'Muscle' }];
}

/**
 * Macrociclo: bloques en orden. Fuerza alterna acumulación (más sets) y fuerza (más peso) y termina en un pico;
 * músculo acumula en bloques que empiezan con más sets que el anterior, hasta un tope; mantenimiento repite el mismo.
 */
export function planMacrocycle(goal: Goal, weeks: number): PlannedBlock[] {
  if (goal === 'strength') {
    const last = weeks <= 12 ? 3 : 4;
    const pairs = Math.ceil((weeks - last) / 12);
    return numbered([...split(weeks - last, pairs * 2).map((n, i) => (i % 2 ? strength(n) : accumulation(n))), peak(last)]);
  }
  const lengths = split(weeks, Math.ceil(weeks / 6));
  return numbered(goal === 'maintenance' ? lengths.map(maintenance) : lengths.map((n, i) => accumulation(n, i ? 110 : 100, i ? 'More sets than the first block' : 'Adds sets and reps from your current level')));
}

/** `+1 rep each week`, `75 to 85% of 1RM`… */
export function describeProgression(p: Progression, weeks: number): string {
  if (weeks === 1 && p.deload) return `${p.deloadLoadPct}% less weight, ${p.deloadSetsPct}% fewer sets`;
  if (p.mode === 'percent') return p.pctStart === p.pctEnd ? `${p.pctStart}% of 1RM` : `${p.pctStart} to ${p.pctEnd}% of 1RM`;
  if (p.mode === 'reps') return `+${p.stepReps} ${p.stepReps === 1 ? 'rep' : 'reps'} each week`;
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
