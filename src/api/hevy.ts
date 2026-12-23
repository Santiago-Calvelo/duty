import { api } from './client';

export interface SyncState {
  /** `never`: el servidor aún no ha sincronizado a este usuario desde que arrancó. */
  status: 'never' | 'running' | 'idle' | 'error';
  startedAt?: string;
  finishedAt?: string;
  error?: 'rate_limited' | 'failed';
  /** Segundos hasta poder pedir otra. */
  waitSeconds: number;
}

export interface RoutineSummary {
  id: string;
  title: string;
  exerciseCount: number;
  /** Sets de trabajo por músculo principal. */
  muscles: { muscle: string; sets: number }[];
}

export interface RoutinesPage {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
  routines: RoutineSummary[];
}

export interface RoutineSet {
  index: number;
  type: 'normal' | 'warmup' | 'dropset' | 'failure' | string;
  reps: number | null;
  repRange: { start: number | null; end: number | null } | null;
  weightKg: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  rpe: number | null;
  /** Solo en las sesiones de un programa: Hevy no tiene RIR. */
  rir?: number | null;
}

export interface RoutineExercise {
  index: number;
  title: string;
  thumbnailUrl: string | null;
  restSeconds: number | null;
  supersetId: number | null;
  notes: string[];
  sets: RoutineSet[];
}

export interface RoutineDetail {
  id: string;
  title: string;
  exercises: RoutineExercise[];
}

// La pide el usuario con el botón (y el primer ingreso); el servidor aplica el cooldown.
export const requestSync = () => api<SyncState>('/sync', { method: 'POST' });
export const getSyncStatus = () => api<SyncState>('/sync/status');
export const getRoutines = (page: number) => api<RoutinesPage>(`/routines?page=${page}&pageSize=20`);
export const getRoutine = (id: string) => api<RoutineDetail>(`/routines/${encodeURIComponent(id)}`);
