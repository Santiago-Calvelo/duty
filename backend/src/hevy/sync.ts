import { prisma } from '../db';
import { hevyGet, HevyRateLimited } from './client';

interface HevyRoutine {
  id: string;
  title: string;
  folder_id: number | null;
  updated_at: string;
  exercises: unknown[];
}
interface Paged {
  page: number;
  page_count: number;
}

export async function* pages<T>(userId: string, path: string, key: string, pageSize: number, query: Record<string, string> = {}) {
  for (let page = 1; ; page++) {
    const res = await hevyGet<Paged & Record<string, T[]>>(userId, path, { ...query, page, pageSize });
    yield res[key] ?? [];
    if (page >= res.page_count) return;
  }
}

export async function syncExerciseTemplates(userId: string): Promise<number> {
  let n = 0;
  for await (const items of pages<Record<string, unknown> & { id: string; title: string }>(userId, '/v1/exercise_templates', 'exercise_templates', 100)) {
    for (const t of items) {
      const data = {
        title: t.title,
        type: (t.type as string) ?? null,
        primaryMuscleGroup: (t.primary_muscle_group as string) ?? null,
        isCustom: Boolean(t.is_custom),
        raw: t as object,
      };
      await prisma.exerciseTemplate.upsert({
        where: { userId_hevyId: { userId, hevyId: t.id } },
        create: { userId, hevyId: t.id, ...data },
        update: data,
      });
      n++;
    }
  }
  return n;
}

// Hevy no tiene eventos para rutinas: cada sync relee la lista completa (pocas rutinas, pageSize máx. 10).
export async function syncRoutines(userId: string): Promise<number> {
  const seen: string[] = [];
  for await (const items of pages<HevyRoutine>(userId, '/v1/routines', 'routines', 10)) {
    for (const r of items) {
      seen.push(r.id);
      const data = { title: r.title, folderId: r.folder_id, hevyUpdatedAt: new Date(r.updated_at), deletedAt: null, raw: r as object };
      await prisma.hevyRoutine.upsert({
        where: { userId_hevyId: { userId, hevyId: r.id } },
        create: { userId, hevyId: r.id, ...data },
        update: data,
      });
    }
  }
  // Solo se llega aquí si la lista completa se leyó sin error. RN-57: una baja en Hevy deja la fila (para no
  // romper referencias de Programs) y purga el contenido.
  await prisma.hevyRoutine.updateMany({
    where: { userId, deletedAt: null, hevyId: { notIn: seen } },
    data: { deletedAt: new Date(), raw: {} },
  });
  return seen.length;
}

export interface SyncState {
  status: 'running' | 'idle' | 'error';
  startedAt: string;
  finishedAt?: string;
  templates?: number;
  routines?: number;
  error?: 'rate_limited' | 'failed';
}

// El usuario no controla la sync (protege el límite de Hevy, compartido por todos): la app la lanza sola y el
// servidor ignora las peticiones que lleguen antes de que pase el cooldown.
export const cooldown = { ms: 5 * 60_000 };

// shortcut: estado y candado en memoria (una sola instancia); con varias, usar un candado en Postgres.
const states = new Map<string, SyncState>();

export const syncState = (userId: string) => states.get(userId) ?? null;

/** Lanza la sync en segundo plano. Si ya hay una en curso, o terminó hace menos del cooldown, devuelve ese estado. */
export function startSync(userId: string): { state: SyncState; done: Promise<void> } {
  const current = states.get(userId);
  if (current?.status === 'running') return { state: current, done: Promise.resolve() };
  if (current?.finishedAt && Date.now() - Date.parse(current.finishedAt) < cooldown.ms) {
    return { state: current, done: Promise.resolve() };
  }
  const state: SyncState = { status: 'running', startedAt: new Date().toISOString() };
  states.set(userId, state);
  const done = (async () => {
    try {
      state.templates = await syncExerciseTemplates(userId);
      state.routines = await syncRoutines(userId);
      state.status = 'idle';
    } catch (err) {
      state.status = 'error';
      state.error = err instanceof HevyRateLimited ? 'rate_limited' : 'failed';
      console.error('sync failed', err);
    } finally {
      state.finishedAt = new Date().toISOString();
    }
  })();
  return { state, done };
}
