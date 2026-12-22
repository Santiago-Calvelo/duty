import type { Program, TrainingSession, WeekPlan } from './types.ts';

/** Variación relativa (fracción) de `current` respecto de `previous`; `null` si la base es 0 o falta. */
export function relativeChange(current: number, previous: number | null | undefined): number | null {
  if (previous == null || previous === 0) return null;
  return (current - previous) / previous;
}

export function getWeek(program: Program, weekIndex: number): WeekPlan | undefined {
  return program.weeks.find((w) => w.index === weekIndex);
}

/** Variación del volumen planificado de una semana respecto de la anterior. */
export function weeklyVolumeChange(program: Program, weekIndex: number): number | null {
  const week = getWeek(program, weekIndex);
  const previous = getWeek(program, weekIndex - 1);
  if (!week || !previous) return null;
  return relativeChange(week.plannedSets, previous.plannedSets);
}

/** Variación de los kilos planificados de una semana respecto de la anterior; `null` si no hay kilos con qué comparar. */
export function weeklyLoadChange(program: Program, weekIndex: number): number | null {
  const week = getWeek(program, weekIndex);
  return week ? relativeChange(week.tonnageKg, getWeek(program, weekIndex - 1)?.tonnageKg) : null;
}

export function totalPlannedSets(program: Program): number {
  return program.weeks.reduce((sum, w) => sum + w.plannedSets, 0);
}

export function sessionsForWeek(program: Program, weekIndex: number): TrainingSession[] {
  return program.sessions.filter((s) => s.weekIndex === weekIndex).sort((a, b) => a.day - b.day);
}

export function nextSession(program: Program): TrainingSession | undefined {
  const upcoming = program.sessions
    .filter((s) => s.status !== 'past')
    .sort((a, b) => a.weekIndex - b.weekIndex || a.day - b.day);
  return upcoming.find((s) => s.isToday) ?? upcoming[0];
}

/** Valor máximo del eje Y redondeado hacia arriba a un múltiplo de `step`; el eje empieza en 0. */
export function niceAxisMax(values: number[], step = 25): number {
  const max = Math.max(0, ...values);
  return Math.max(step, Math.ceil(max / step) * step);
}
