import { prisma } from '../db';
import type { Prisma } from '../generated/prisma/client';
import { hevyGet, HevyRateLimited } from './client';

interface HevySet {
  index: number;
  type: string;
  weight_kg: number | null;
  reps: number | null;
  distance_meters: number | null;
  duration_seconds: number | null;
  rpe: number | null;
}
interface HevyExercise {
  index: number;
  title: string;
  exercise_template_id: string;
  sets: HevySet[];
}
interface HevyWorkout {
  id: string;
  title: string;
  start_time: string;
  end_time: string | null;
  updated_at: string;
  exercises: HevyExercise[];
}
type WorkoutEvent = { type: 'updated'; workout: HevyWorkout } | { type: 'deleted'; id: string; deleted_at: string };
interface Paged {
  page: number;
  page_count: number;
}

const CURSOR = 'workout_events';
// Hevy muestra 3 meses de historial a las cuentas gratuitas (dato del producto, no cubierto por la documentación
// de la API): para no traer más de lo que la cuenta ve en Hevy, el import se limita a esa ventana.
const FREE_WINDOW_MONTHS = 3;
// Solape con la sync anterior: cubre desfases de reloj. El upsert es idempotente, así que repetir es seguro.
const OVERLAP_MS = 60_000;

async function* pages<T>(userId: string, path: string, key: string, pageSize: number, query: Record<string, string> = {}) {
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

async function templateId(userId: string, hevyId: string, title: string): Promise<string> {
  // Si el catálogo aún no trae la plantilla, se crea una fila mínima; la próxima sync del catálogo la completa.
  const t = await prisma.exerciseTemplate.upsert({
    where: { userId_hevyId: { userId, hevyId } },
    create: { userId, hevyId, title, raw: {} },
    update: {},
  });
  return t.id;
}

async function saveWorkout(userId: string, w: HevyWorkout) {
  const exercises: Omit<Prisma.PerformedExerciseUncheckedCreateInput, 'workoutId'>[] = [];
  for (const e of w.exercises) {
    exercises.push({
      position: e.index,
      exerciseTemplateId: await templateId(userId, e.exercise_template_id, e.title),
      sets: {
        create: e.sets.map((s) => ({
          position: s.index,
          setType: s.type,
          reps: s.reps,
          weightKg: s.weight_kg,
          rpe: s.rpe,
          durationSeconds: s.duration_seconds,
          distanceMeters: s.distance_meters,
        })),
      },
    });
  }
  const data = {
    title: w.title,
    startedAt: new Date(w.start_time),
    endedAt: w.end_time ? new Date(w.end_time) : null,
    hevyUpdatedAt: new Date(w.updated_at),
    deletedAt: null,
    raw: w as object,
  };
  await prisma.$transaction(async (tx) => {
    const row = await tx.performedWorkout.upsert({
      where: { userId_hevyWorkoutId: { userId, hevyWorkoutId: w.id } },
      create: { userId, hevyWorkoutId: w.id, ...data },
      update: data,
    });
    await tx.performedExercise.deleteMany({ where: { workoutId: row.id } });
    for (const e of exercises) await tx.performedExercise.create({ data: { workoutId: row.id, ...e } });
  });
}

// RN-57: una baja en Hevy conserva solo la fila (id, título, fechas) para no romper asociaciones
// con sesiones planificadas; se purga el contenido (`raw`, ejercicios y sets).
async function purgeWorkout(userId: string, hevyWorkoutId: string, deletedAt: string) {
  const row = await prisma.performedWorkout.findUnique({ where: { userId_hevyWorkoutId: { userId, hevyWorkoutId } } });
  if (!row) return;
  await prisma.$transaction([
    prisma.performedExercise.deleteMany({ where: { workoutId: row.id } }),
    prisma.performedWorkout.update({ where: { id: row.id }, data: { deletedAt: new Date(deletedAt), raw: {} } }),
  ]);
}

async function findWorkout(userId: string, hevyWorkoutId: string) {
  return prisma.performedWorkout.findUnique({ where: { userId_hevyWorkoutId: { userId, hevyWorkoutId } } });
}

// Ediciones y bajas desde la última sync. Hevy ordena de más nuevo a más antiguo: un id borrado no se
// reanima con un evento viejo, y una versión más vieja no pisa a una más nueva.
async function applyEvents(userId: string, since: string, cutoff: Date | null): Promise<{ updated: number; deleted: number }> {
  const deletedIds = new Set<string>();
  let updated = 0;
  let deleted = 0;
  for await (const events of pages<WorkoutEvent>(userId, '/v1/workouts/events', 'events', 10, { since })) {
    for (const ev of events) {
      if (ev.type === 'deleted') {
        deletedIds.add(ev.id);
        await purgeWorkout(userId, ev.id, ev.deleted_at);
        deleted++;
        continue;
      }
      const w = ev.workout;
      if (deletedIds.has(w.id)) continue;
      const existing = await findWorkout(userId, w.id);
      if (existing && existing.hevyUpdatedAt >= new Date(w.updated_at)) continue;
      if (!existing && cutoff && new Date(w.start_time) < cutoff) continue; // fuera de la ventana de la cuenta
      await saveWorkout(userId, w);
      updated++;
    }
  }
  return { updated, deleted };
}

// Altas: /workouts/events solo documenta ediciones y bajas (y con since=1970 no devuelve el historial).
// Cuenta Pro (sin ventana): se compara el conteo remoto con el local y, si faltan, se recorre la lista.
// Cuenta gratuita: la lista viene de más nuevo a más antiguo por start_time, así que se recorre hasta salir de la ventana.
async function importMissing(userId: string, cutoff: Date | null): Promise<number> {
  let missing = Infinity;
  if (!cutoff) {
    const { workout_count } = await hevyGet<{ workout_count: number }>(userId, '/v1/workouts/count');
    const local = await prisma.performedWorkout.count({ where: { userId, deletedAt: null } });
    missing = workout_count - local;
    if (missing <= 0) return 0;
  }
  let imported = 0;
  for await (const items of pages<HevyWorkout>(userId, '/v1/workouts', 'workouts', 10)) {
    for (const w of items) {
      if (cutoff && new Date(w.start_time) < cutoff) return imported;
      if (await findWorkout(userId, w.id)) continue;
      await saveWorkout(userId, w);
      imported++;
      if (--missing <= 0) return imported;
    }
  }
  return imported;
}

async function importCutoff(userId: string): Promise<Date | null> {
  const { data } = await hevyGet<{ data: { is_pro: boolean } }>(userId, '/v1/user/info');
  if (data.is_pro) return null;
  const d = new Date();
  d.setMonth(d.getMonth() - FREE_WINDOW_MONTHS);
  return d;
}

export async function syncWorkouts(userId: string): Promise<{ updated: number; deleted: number; windowMonths: number | null }> {
  const startedAt = Date.now();
  const cursor = await prisma.syncCursor.findUnique({ where: { userId_resource: { userId, resource: CURSOR } } });
  const cutoff = await importCutoff(userId);
  const changes = cursor ? await applyEvents(userId, cursor.cursor, cutoff) : { updated: 0, deleted: 0 };
  const imported = await importMissing(userId, cutoff);

  const next = new Date(startedAt - OVERLAP_MS).toISOString();
  await prisma.syncCursor.upsert({
    where: { userId_resource: { userId, resource: CURSOR } },
    create: { userId, resource: CURSOR, cursor: next },
    update: { cursor: next },
  });
  return { updated: changes.updated + imported, deleted: changes.deleted, windowMonths: cutoff ? FREE_WINDOW_MONTHS : null };
}

export interface SyncState {
  status: 'running' | 'idle' | 'error';
  startedAt: string;
  finishedAt?: string;
  templates?: number;
  updated?: number;
  deleted?: number;
  /** Meses de historial que importa la cuenta (gratuita); `null` = historial completo (Pro). */
  windowMonths?: number | null;
  error?: 'rate_limited' | 'failed';
}

// shortcut: estado y candado en memoria (una sola instancia); con varias, usar un candado en Postgres.
const states = new Map<string, SyncState>();

export const syncState = (userId: string) => states.get(userId) ?? null;

/** Lanza la sync en segundo plano; si ya hay una en curso para el usuario devuelve esa. */
export function startSync(userId: string): { state: SyncState; done: Promise<void> } {
  const current = states.get(userId);
  if (current?.status === 'running') return { state: current, done: Promise.resolve() };
  const state: SyncState = { status: 'running', startedAt: new Date().toISOString() };
  states.set(userId, state);
  const done = (async () => {
    try {
      state.templates = await syncExerciseTemplates(userId);
      Object.assign(state, await syncWorkouts(userId), { status: 'idle' });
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
