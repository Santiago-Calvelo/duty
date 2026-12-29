import { prisma } from '../db';
import { cooldown, pages } from './sync';

export interface HevyWorkoutRaw {
  id: string;
  title: string;
  routine_id?: string | null;
  start_time: string;
  end_time?: string | null;
  updated_at: string;
  exercises: { title: string; exercise_template_id: string; sets: { type: string; weight_kg?: number | null; reps?: number | null }[] }[];
}
type WorkoutEvent = { type: 'updated'; workout: HevyWorkoutRaw } | { type: 'deleted'; id: string };

const RESOURCE = 'workouts';

export const forgetWorkoutCursor = (userId: string) => prisma.syncCursor.deleteMany({ where: { userId, resource: RESOURCE } });

/** Hasta cuándo se conocen los entrenos; `null` si todavía no se leyeron. */
export async function workoutsSyncedAt(userId: string): Promise<Date | null> {
  const row = await prisma.syncCursor.findUnique({ where: { userId_resource: { userId, resource: RESOURCE } } });
  return row && new Date(row.cursor);
}

/** Rutinas de Hevy que pertenecen a algún programa: lo único cuyos entrenos se guardan. */
async function programRoutines(userId: string) {
  const rows = await prisma.routineTemplate.findMany({ where: { userId, programId: { not: null } }, select: { hevyRoutineId: true } });
  return new Set(rows.flatMap((r) => r.hevyRoutineId ?? []));
}

export async function dropOrphanWorkouts(userId: string): Promise<void> {
  const routines = await programRoutines(userId);
  const stored = await prisma.performedWorkout.findMany({ where: { userId }, select: { id: true, raw: true } });
  const orphans = stored.filter((w) => !routines.has((w.raw as unknown as HevyWorkoutRaw).routine_id ?? ''));
  await prisma.performedWorkout.deleteMany({ where: { id: { in: orphans.map((w) => w.id) } } });
}

/** Trae de Hevy las altas, cambios y bajas de entrenos desde la última vez (o desde el primer programa). */
export async function syncWorkouts(userId: string): Promise<void> {
  const startedAt = new Date();
  const cursor = await prisma.syncCursor.findUnique({ where: { userId_resource: { userId, resource: RESOURCE } } });
  if (cursor && Date.now() - cursor.updatedAt.getTime() < cooldown.ms) return;
  let since = cursor?.cursor;
  if (!since) {
    const first = await prisma.macrocycle.findFirst({ where: { userId, startDate: { not: null } }, orderBy: { startDate: 'asc' } });
    if (!first) return;
    // Un día antes: la fecha de inicio es local y la de Hevy, UTC.
    since = new Date(first.startDate!.getTime() - 86_400_000).toISOString();
  }
  const events: WorkoutEvent[] = [];
  for await (const items of pages<WorkoutEvent>(userId, '/v1/workouts/events', 'events', 10, { since })) events.push(...items);

  const routines = await programRoutines(userId);
  const gone: string[] = [];
  for (const e of events) {
    if (e.type === 'deleted') gone.push(e.id);
    else if (!routines.has(e.workout.routine_id ?? '')) gone.push(e.workout.id);
    else {
      const w = e.workout;
      const data = { title: w.title, startedAt: new Date(w.start_time), endedAt: w.end_time ? new Date(w.end_time) : null, hevyUpdatedAt: new Date(w.updated_at), deletedAt: null, raw: w as object };
      await prisma.performedWorkout.upsert({ where: { userId_hevyWorkoutId: { userId, hevyWorkoutId: w.id } }, create: { userId, hevyWorkoutId: w.id, ...data }, update: data });
    }
  }
  await prisma.performedWorkout.deleteMany({ where: { userId, hevyWorkoutId: { in: gone } } });
  // Un programa creado mientras tanto pudo empezar antes de este tramo: la próxima vez se lee desde su inicio.
  if (await prisma.program.count({ where: { userId, createdAt: { gte: startedAt } } })) return;
  // Recién ahora: si algo falla antes, la próxima vez se relee el mismo tramo.
  await prisma.syncCursor.upsert({ where: { userId_resource: { userId, resource: RESOURCE } }, create: { userId, resource: RESOURCE, cursor: startedAt.toISOString() }, update: { cursor: startedAt.toISOString(), updatedAt: new Date() } });
}
