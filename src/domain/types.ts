/**
 * Modelo de datos mínimo que consume la UI. NO es el contrato de datos definitivo
 * (docs/04-domain-model.md es conceptual); solo tipa los datos de ejemplo locales.
 */

export type SessionStatus = 'completed' | 'in-progress' | 'planned';
export type WeekStatus = 'completed' | 'in-progress' | 'planned';

export interface Intensity {
  /** Valor numérico de la intensidad. */
  value: number;
  /** Unidad explícita: solo se muestra %1RM cuando el modelo lo declara. */
  unit: '%1RM';
}

export interface WeekPlan {
  /** Número de semana dentro del mesociclo, desde 1. */
  index: number;
  status: WeekStatus;
  /** Series (sets) planificadas. */
  plannedSets: number;
  /** Series ejecutadas; `null` = sin datos (no es cero). */
  actualSets: number | null;
}

export interface TrainingSession {
  id: string;
  /** Semana del mesociclo a la que pertenece (desde 1). */
  weekIndex: number;
  /** Día dentro del microciclo (desde 1). */
  day: number;
  title: string;
  status: SessionStatus;
  /** Programada para hoy. */
  isToday: boolean;
  exerciseCount: number;
}

export interface Program {
  id: string;
  name: string;
  mesocycleNumber: number;
  /** Fase del mesociclo (p. ej. Acumulación). */
  phase: string;
  /** Semana actual (desde 1). */
  currentWeek: number;
  sessionsPerWeek: number;
  /** Intensidad planificada de la semana actual; `null` si no hay dato. */
  currentIntensity: Intensity | null;
  objective: string;
  weeks: WeekPlan[];
  /** Solo hay sesiones detalladas para algunas semanas. */
  sessions: TrainingSession[];
}

export type ProgramSection = 'resumen' | 'semanas' | 'sesiones';
