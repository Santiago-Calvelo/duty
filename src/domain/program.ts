import type { ProgramDetail, ProgramSummary } from '@/api/programs';

import type { Program } from './types.ts';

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
      rir: w.rir,
      status: w.week < now.week ? 'completed' : w.week === now.week ? 'in-progress' : 'planned',
      plannedSets: w.plannedSets,
      muscles: w.muscles,
      tonnageKg: w.tonnageKg,
      actualSets: null,
    })),
    sessions: detail.weeks.flatMap((w) =>
      w.sessions.map((s) => ({
        id: s.id,
        weekIndex: w.week,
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

/** `Accumulation · Week 3 of 8`, o cuándo empieza o que terminó. */
export function programContext(p: ProgramSummary, today: Date, formatDate: (iso: string) => string): string {
  const { week } = programToday(p.startDate, today);
  const total = totalWeeks(p);
  if (week < 1) return `${total} weeks · Starts ${formatDate(`${p.startDate}T00:00`)}`;
  if (week > total) return `${total} weeks · Finished`;
  let end = 0;
  const block = p.mesocycles.find((m) => week <= (end += m.weeks))!;
  return `${block.name} · Week ${week} of ${total}`;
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

/** Reps de los sets de una semana: `8`, `6-8` o, si cambian de un set a otro, `10/8/6`. */
export const formatSetReps = (sets: { min: number | null; max: number | null }[]) => [...new Set(sets.map((s) => formatReps(s.min, s.max)))].filter(Boolean).join('/');
