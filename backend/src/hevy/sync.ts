import { prisma } from '../db';
import { HevyDisconnected } from '../auth/hevy';
import { syncWorkouts } from './workouts';
import { hevyGet, HevyRateLimited } from './client';
import type { WeightUnit } from '../programs/plan';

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

/** Lee la unidad de peso que el usuario eligió en Hevy. Es accesoria: si Hevy no la da, queda la guardada. */
export async function syncWeightUnit(userId: string): Promise<WeightUnit | null> {
  try {
    const { data } = await hevyGet<{ data: { weight_unit?: string } }>(userId, '/v1/user/info');
    const weightUnit = data.weight_unit === 'lbs' ? 'lbs' : 'kg'; // Hevy: kg si no eligió
    await prisma.user.update({ where: { id: userId }, data: { weightUnit } });
    return weightUnit;
  } catch (err) {
    if (err instanceof HevyDisconnected) throw err;
    console.error('weight unit failed', err);
    return null;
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
  error?: 'rate_limited' | 'disconnected' | 'failed';
}

// La pide el usuario con un botón (Hevy mira con malos ojos la sync continua, términos §5). El servidor ignora
// las peticiones antes de que pase el cooldown: el límite de Hevy es por IP y lo comparten todos.
export const cooldown = { ms: 5 * 60_000 };

// shortcut: estado y candado en memoria (una sola instancia); con varias, usar un candado en Postgres.
const states = new Map<string, SyncState>();

export const syncState = (userId: string) => states.get(userId) ?? null;

const PROFILE = 'profile';

/** Lo que ve la app: el estado, cuándo fue la última y cuánto falta para poder pedir otra. */
export async function syncStatus(userId: string) {
  const state = states.get(userId);
  // La sync corre en segundo plano: la desconexión se avisa acá, una vez, para que al volver a entrar no se repita.
  if (state?.error === 'disconnected') {
    states.delete(userId);
    throw new HevyDisconnected();
  }
  const saved = state?.finishedAt ? null : await prisma.syncCursor.findUnique({ where: { userId_resource: { userId, resource: PROFILE } } });
  const finishedAt = state?.finishedAt ?? saved?.cursor;
  const wait = finishedAt ? Math.max(0, Math.ceil((Date.parse(finishedAt) + cooldown.ms - Date.now()) / 1000)) : 0;
  return { status: state?.status ?? (finishedAt ? 'idle' : 'never'), finishedAt, error: state?.error, waitSeconds: wait };
}

/** Relee de Hevy unas rutinas antes de planificar sobre ellas. Si Hevy no responde, vale lo guardado. */
export async function refreshRoutines(userId: string, ids: string[]): Promise<void> {
  const rows = await prisma.hevyRoutine.findMany({ where: { userId, deletedAt: null, id: { in: ids } }, select: { hevyId: true } });
  for (const { hevyId } of rows) {
    try {
      const { routine: r } = await hevyGet<{ routine: HevyRoutine }>(userId, `/v1/routines/${encodeURIComponent(hevyId)}`);
      await prisma.hevyRoutine.update({ where: { userId_hevyId: { userId, hevyId } }, data: { title: r.title, hevyUpdatedAt: new Date(r.updated_at), raw: r as object } });
    } catch (err) {
      if (err instanceof HevyDisconnected) throw err;
      console.error('routine refresh failed', err);
    }
  }
}

/** Lanza la sync en segundo plano. Si ya hay una en curso, o terminó hace menos del cooldown, devuelve ese estado. */
export function startSync(userId: string): { state: SyncState; done: Promise<void> } {
  const current = states.get(userId);
  if (current?.status === 'running') return { state: current, done: Promise.resolve() };
  if (current?.finishedAt && current.error !== 'disconnected' && Date.now() - Date.parse(current.finishedAt) < cooldown.ms) {
    return { state: current, done: Promise.resolve() };
  }
  const state: SyncState = { status: 'running', startedAt: new Date().toISOString() };
  states.set(userId, state);
  const done = (async () => {
    try {
      await syncWeightUnit(userId);
      state.templates = await syncExerciseTemplates(userId);
      state.routines = await syncRoutines(userId);
      await syncWorkouts(userId);
      // Para que "última sincronización" sobreviva a un reinicio del servidor.
      const now = new Date().toISOString();
      await prisma.syncCursor.upsert({ where: { userId_resource: { userId, resource: PROFILE } }, create: { userId, resource: PROFILE, cursor: now }, update: { cursor: now } });
      state.status = 'idle';
    } catch (err) {
      state.status = 'error';
      state.error = err instanceof HevyRateLimited ? 'rate_limited' : err instanceof HevyDisconnected ? 'disconnected' : 'failed';
      console.error('sync failed', err);
    } finally {
      state.finishedAt = new Date().toISOString();
    }
  })();
  return { state, done };
}
