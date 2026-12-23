/** Modelo de un programa para la UI: lo que envía el backend más lo que depende de la fecha de hoy (`toProgram`). */

import type { ProgramSummary } from '@/api/programs';

/** `past`: su día ya pasó. Duty no importa el historial de Hevy, así que no afirma que se completó. */
export type SessionStatus = 'past' | 'planned';
export type WeekStatus = 'completed' | 'in-progress' | 'planned';

export interface WeekPlan {
  /** Número de semana dentro del programa, desde 1. */
  index: number;
  /** Posición del mesociclo en el programa, desde 0. */
  mesocycle: number;
  deload: boolean;
  /** Normal, carga o descarga; `null` en los programas anteriores a los tipos de semana. */
  kind: 'normal' | 'load' | 'deload' | null;
  /** RIR promedio de los sets planificados. */
  rirAvg: number | null;
  /** RIR planificado de la semana; `null` si ningún set lo tiene. */
  rir: { min: number; max: number } | null;
  status: WeekStatus;
  /** Series (sets) planificadas. */
  plannedSets: number;
  /** Sets planificados por músculo principal, de mayor a menor. */
  muscles: { muscle: string; sets: number }[];
  /** Kilos por reps planificados. */
  tonnageKg: number;
  /** % promedio del 1RM planificado; `null` si ningún ejercicio tiene 1RM. */
  pctAvg: number | null;
  /** Series ejecutadas; `null` = sin datos (no es cero). */
  actualSets: number | null;
}

export interface TrainingSession {
  id: string;
  /** Semana del programa a la que pertenece (desde 1). */
  weekIndex: number;
  routineId: string;
  /** Día de la semana, de 1 (lunes) a 7. */
  day: number;
  title: string;
  status: SessionStatus;
  /** Programada para hoy. */
  isToday: boolean;
  exerciseCount: number;
}

/** Rutina de Hevy incluida en el programa. */
export interface ProgramRoutine {
  id: string;
  title: string;
  /** Semana que tiene ahora en Hevy; `outdated`: el plan de esa semana cambió después de enviarla. */
  published: { week: number; outdated: boolean } | null;
}

export interface Program {
  id: string;
  name: string;
  objective: string | null;
  /** Lunes de la primera semana, `YYYY-MM-DD`. */
  startDate: string;
  mesocycles: ProgramSummary['mesocycles'];
  /** Semana actual (desde 1); la primera si aún no empezó y la última si ya terminó. */
  currentWeek: number;
  phase: 'upcoming' | 'active' | 'finished';
  weeks: WeekPlan[];
  sessions: TrainingSession[];
  routines: ProgramRoutine[];
}

export type ProgramSection = 'week' | 'mesocycle' | 'macrocycle';
