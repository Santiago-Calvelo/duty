import { api } from './client';

export interface SyncState {
  /** `never`: el usuario aún no ha sincronizado desde que arrancó el servidor. */
  status: 'never' | 'running' | 'idle' | 'error';
  startedAt?: string;
  finishedAt?: string;
  updated?: number;
  deleted?: number;
  /** Meses de historial que importa la cuenta; `null` = historial completo (Pro). */
  windowMonths?: number | null;
  error?: 'rate_limited' | 'failed';
}

export interface WorkoutSummary {
  id: string;
  title: string;
  startedAt: string;
  endedAt: string | null;
  exerciseCount: number;
}

export interface WorkoutsPage {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
  workouts: WorkoutSummary[];
}

export const startSync = () => api<SyncState>('/sync', { method: 'POST' });
export const getSyncStatus = () => api<SyncState>('/sync/status');
export const getWorkouts = (page: number) => api<WorkoutsPage>(`/workouts?page=${page}&pageSize=20`);
