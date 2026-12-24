import type { ProgramDetail, ProgramSummary, WeekExercise } from '@/api/programs';

import type { Program } from './types.ts';
import { weightUnit } from './units.ts';

const DAY_MS = 86_400_000;

/** Días de calendario entre `date` (YYYY-MM-DD) y hoy, en la zona horaria del dispositivo. */
function daysSince(date: string, today: Date): number {
  return Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.parse(date)) / DAY_MS);
}

export const totalWeeks = (p: Pick<ProgramSummary, 'mesocycles'>) => p.mesocycles.reduce((n, m) => n + m.weeks, 0);

/** Semana y día de hoy dentro de un programa (desde 1). Fuera de sus fechas, la semana es < 1 o > el total. */
export function programToday(startDate: string, today: Date): { week: number; day: number } {
  const days = daysSince(startDate, today);
  const week = Math.floor(days / 7);
  return { week: week + 1, day: days - week * 7 + 1 };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Lunes de la semana de hoy, más `weeks` semanas: `YYYY-MM-DD`. */
export function mondayOf(today: Date, weeks = 0): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) + weeks * 7);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Añade a un programa lo que depende de la fecha: semana actual y estado de cada semana y sesión. */
export function toProgram(detail: ProgramDetail, today: Date): Program {
  const now = programToday(detail.startDate, today);
  const total = detail.weeks.length;
  return {
    id: detail.id,
    name: detail.name,
    objective: detail.objective,
    startDate: detail.startDate,
    mesocycles: detail.mesocycles,
    routines: detail.routines,
    phase: now.week < 1 ? 'upcoming' : now.week > total ? 'finished' : 'active',
    currentWeek: Math.min(Math.max(now.week, 1), total),
    weeks: detail.weeks.map((w) => ({
      index: w.week,
      mesocycle: w.mesocycle,
      deload: w.deload,
      kind: w.kind,
      rirAvg: w.rirAvg,
      rir: w.rir,
      status: w.week < now.week ? 'completed' : w.week === now.week ? 'in-progress' : 'planned',
      plannedSets: w.plannedSets,
      muscles: w.muscles,
      tonnageKg: w.tonnageKg,
      pctAvg: w.pctAvg,
      actualSets: null,
    })),
    sessions: detail.weeks.flatMap((w) =>
      w.sessions.map((s) => ({
        id: s.id,
        weekIndex: w.week,
        routineId: s.routineId,
        day: s.day,
        title: s.title,
        exerciseCount: s.exerciseCount,
        isToday: w.week === now.week && s.day === now.day,
        status: w.week < now.week || (w.week === now.week && s.day < now.day) ? ('past' as const) : ('planned' as const),
      })),
    ),
  };
}

/** El programa en curso; si no hay, el próximo en empezar; si no, el último creado. La lista viene del más nuevo al más viejo. */
export function pickActive(programs: ProgramSummary[], today: Date): ProgramSummary | undefined {
  const week = (p: ProgramSummary) => programToday(p.startDate, today).week;
  const upcoming = programs.filter((p) => week(p) < 1).sort((a, b) => a.startDate.localeCompare(b.startDate));
  return programs.find((p) => week(p) >= 1 && week(p) <= totalWeeks(p)) ?? upcoming[0] ?? programs[0];
}

/** El mesociclo actual como programa: los gráficos muestran un bloque a la vez. */
export function currentMesocycle(program: Program): Program {
  const block = program.weeks[program.currentWeek - 1].mesocycle;
  return { ...program, weeks: program.weeks.filter((w) => w.mesocycle === block) };
}

/** `Accumulation, week 3 of 8`, contando las semanas del programa o las del mesociclo; o cuándo empieza, o que terminó. */
export function programContext(p: ProgramSummary, today: Date, formatDate: (iso: string) => string, scope: 'program' | 'mesocycle' = 'program'): string {
  const { week } = programToday(p.startDate, today);
  const total = totalWeeks(p);
  if (week < 1) return `${weeksText(total)}, starts ${formatDate(`${p.startDate}T00:00`)}`;
  if (week > total) return `${weeksText(total)}, finished`;
  let end = 0;
  const block = p.mesocycles.find((m) => week <= (end += m.weeks))!;
  if (total === 1) return 'This week';
  return scope === 'program' ? `${block.name}, week ${week} of ${total}` : `${block.name}, week ${week - end + block.weeks} of ${block.weeks}`;
}

/** Rutinas que no tienen en Hevy la semana actual tal como está planificada. */
export const pendingRoutines = (p: Program) => p.routines.filter((r) => r.published?.week !== p.currentWeek || r.published.outdated);

// ---------- Campos de texto ----------

/** Número escrito por el usuario (coma o punto). `null`: vacío. `undefined`: no es válido. */
export function parseNumber(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : undefined;
}

/** Lo escrito en un stepper, si vale: entero salvo `decimal`, y dentro de sus topes. */
export function typedNumber(text: string, { min, max, decimal = false }: { min: number; max: number; decimal?: boolean }): number | undefined {
  const n = parseNumber(text);
  return n != null && n >= min && n <= max && (decimal || Number.isInteger(n)) ? n : undefined;
}

/** `8` o `6-8`. `null`: vacío. `undefined`: no es válido. */
export function parseReps(text: string): { min: number; max: number } | null | undefined {
  if (text.trim() === '') return null;
  const m = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(text);
  if (!m) return undefined;
  const min = Number(m[1]);
  const max = Number(m[2] ?? m[1]);
  return min <= max ? { min, max } : undefined;
}

export const formatReps = (min: number | null, max: number | null) => (min == null && max == null ? '' : min === max ? String(min) : `${min ?? '?'}-${max ?? '?'}`);

/** Reps de los sets de una semana: `8`, `6-8` o, si cambian de un set a otro, `1×5 + 2×9-11`. */
export function formatSetReps(sets: { min: number | null; max: number | null }[]): string {
  const groups: { reps: string; count: number }[] = [];
  for (const s of sets) {
    const reps = formatReps(s.min, s.max);
    if (!reps) continue;
    const last = groups.at(-1);
    if (last?.reps === reps) last.count++;
    else groups.push({ reps, count: 1 });
  }
  return groups.length > 1 ? groups.map((g) => `${g.count}×${g.reps}`).join(' + ') : (groups[0]?.reps ?? '');
}
/** Las reps más bajas de la semana; `null` si el ejercicio no lleva reps. */
export function lowestReps({ setReps }: Pick<WeekExercise, 'setReps'>): number | null {
  const all = setReps.flatMap((r) => r.min ?? r.max ?? []);
  return all.length ? Math.min(...all) : null;
}
/** Suma lo mismo a todos los sets, para no perder rangos ni pirámides. */
export const moveReps = (sets: WeekExercise['setReps'], by: number, top = 0) => sets.map((r) => ({ min: r.min == null ? null : r.min + by, max: r.max == null ? null : r.max + by + top }));

/** El rango que comparten todos los sets; `null` si cambia de un set a otro (pirámides). */
export function sharedRange(sets: WeekExercise['setReps']): { min: number; max: number } | null {
  const { min, max } = sets[0] ?? {};
  return min != null && max != null && sets.every((r) => r.min === min && r.max === max) ? { min, max } : null;
}

// ---------- Cambios de una semana ----------

export const weeksText = (n: number) => `${n} ${n === 1 ? 'week' : 'weeks'}`;
/** `Weeks 6 to 10`, o `Week 1` si es una sola. */
export const weekRange = (first: number, weeks: number) => (weeks > 1 ? `Weeks ${first} to ${first + weeks - 1}` : `Week ${first}`);
const setsText = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;

/** Lo que cambia en Hevy respecto a la semana anterior: `80 to 82.5 kg`, `+1 rep`, `4 to 2 sets`, o dos de ellos. Vacío: sigue igual. */
export function weekChange(e: Pick<WeekExercise, 'sets' | 'kg' | 'setReps' | 'previous'>): string[] {
  const { previous: was } = e;
  const changes: string[] = [];
  const [from, to] = [formatSetReps(was.setReps), formatSetReps(e.setReps)];
  if (e.kg !== was.kg) changes.push(was.kg == null || e.kg == null ? `${e.kg ?? 0} ${weightUnit()}` : `${was.kg} to ${e.kg} ${weightUnit()}`);
  if (from !== to) {
    // Se comparan los sets que están en las dos semanas.
    const by = e.setReps.slice(0, was.setReps.length).flatMap((r, i) => [(r.min ?? 0) - (was.setReps[i].min ?? 0), (r.max ?? 0) - (was.setReps[i].max ?? 0)]);
    if (!by.length || by.some((n) => n !== by[0])) changes.push(`${from || '0'} to ${to || '0'} reps`);
    else if (by[0]) changes.push(`${by[0] > 0 ? '+' : '−'}${Math.abs(by[0])} ${Math.abs(by[0]) === 1 ? 'rep' : 'reps'}`);
  }
  if (e.sets !== was.sets) changes.push(`${was.sets} to ${setsText(e.sets)}`);
  return changes;
}

/** `4 sets, 82.5 kg, 6-8 reps`, con lo que tenga el ejercicio. */
export function prescription(e: Pick<WeekExercise, 'sets' | 'kg' | 'setReps'>): string {
  const reps = formatSetReps(e.setReps);
  return [setsText(e.sets), e.kg == null ? null : `${e.kg} ${weightUnit()}`, reps && `${reps} reps`].filter(Boolean).join(', ');
}

/** El siguiente múltiplo de `step` hacia arriba o abajo: de 44 a 45, no a 46.5. */
export const nextLoad = (kg: number, step: number, dir: 1 | -1) => Math.max(0, (dir > 0 ? Math.floor(kg / step) + 1 : Math.ceil(kg / step) - 1) * step);
