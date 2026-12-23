import { randomUUID } from 'node:crypto';
import { HevyDisconnected } from '../auth/hevy';
import { prisma } from '../db';
import { hevyGet, HevyHttpError, hevyPut, HevyRateLimited } from '../hevy/client';
import type { HevyRoutineRaw } from '../hevy/routes';
import { bodyFromHevy, bodyFromPlan, samePrescription, type HevyExerciseBody } from './plan';

type HevyRoutine = HevyRoutineRaw & { id: string; title: string; folder_id: number | null; updated_at: string };

/** Rutina de la que parte un programa. `original`: la de antes de cualquier programa, si no es la misma. */
export type RoutineContent = HevyRoutineRaw & { accessories?: number[]; original?: HevyRoutineRaw };

export interface PublishResult {
  routineId: string;
  title: string;
  status: 'synced' | 'conflict' | 'not_found' | 'rate_limited' | 'error';
}

/** Estados en los que la rutina de Hevy tiene (o tuvo por última vez) una semana del programa. */
export const PUBLISHED = ['SYNCED', 'OUTDATED'] as const;

const readRoutine = async (userId: string, hevyId: string) => (await hevyGet<{ routine: HevyRoutine }>(userId, `/v1/routines/${encodeURIComponent(hevyId)}`)).routine;

/**
 * Lleva una semana del programa a sus rutinas de Hevy; `week` 0 restaura las originales.
 * Una rutina que cambió en Hevy desde la última vez no se pisa sin permiso (RN-42 a RN-44): devuelve `conflict`
 * salvo que venga en `overwrite`. Un fallo en una no detiene al resto (RN-50).
 */
export async function publishWeek(userId: string, programId: string, week: number, overwrite: string[]): Promise<PublishResult[]> {
  const templates = await prisma.routineTemplate.findMany({
    where: { userId, programId },
    orderBy: { name: 'asc' },
    include: {
      sessions: {
        where: { microcycle: { weekIndex: week } },
        orderBy: { day: 'asc' },
        take: 1, // con varios días por semana, todas las sesiones de la rutina son iguales
        include: { exercises: { orderBy: { position: 'asc' }, include: { exerciseTemplate: { select: { hevyId: true } }, sets: { orderBy: { position: 'asc' } } } } },
      },
    },
  });

  const results: PublishResult[] = [];
  for (const t of templates) {
    const session = t.sessions[0];
    if (week > 0 && !session) continue;
    const report = (status: PublishResult['status']) => results.push({ routineId: t.id, title: t.name, status });
    const content = t.content as unknown as RoutineContent;
    const original = content.original ?? content;
    try {
      // Por rutina de Hevy: lo último que tiene pudo enviarlo otro programa.
      const sentHere = { userId, hevyRoutineId: t.hevyRoutineId };
      const last = await prisma.publication.findFirst({ where: { ...sentHere, status: { in: [...PUBLISHED] } }, orderBy: { publishedAt: 'desc' } });
      // Esta semana ya está enviada y el plan no cambió: no se gasta cuota ni se toca lo que el usuario editó después.
      if (week > 0 && last?.status === 'SYNCED' && last.sessionId === session.id) {
        report('synced');
        continue;
      }
      const remote = await readRoutine(userId, t.hevyRoutineId!);
      const expected = last ? (last.payloadSnapshot as unknown as HevyExerciseBody[]) : bodyFromHevy(original);
      const exercises =
        week > 0
          ? bodyFromPlan(session.exercises.map((e) => ({ hevyTemplateId: e.exerciseTemplate.hevyId, supersetId: e.supersetId, restSeconds: e.restSeconds, sets: e.sets })), remote)
          : bodyFromHevy(original);
      const current = bodyFromHevy(remote);
      // Si ya tiene lo que se va a enviar (p. ej. un envío anterior sin confirmar), no es un conflicto.
      if (!samePrescription(current, expected) && !samePrescription(current, exercises) && !overwrite.includes(t.id)) {
        report('conflict');
        continue;
      }
      await hevyPut(userId, `/v1/routines/${encodeURIComponent(t.hevyRoutineId!)}`, { routine: { title: remote.title, folder_id: remote.folder_id, exercises } });
      // Se relee para comparar la próxima vez con lo que Hevy guardó de verdad; si falla, vale lo enviado.
      const saved = await readRoutine(userId, t.hevyRoutineId!).catch(() => null);
      await prisma.$transaction([
        prisma.publication.updateMany({ where: sentHere, data: { status: 'LOCAL' } }),
        ...(week > 0
          ? [
              prisma.publication.create({
                data: {
                  userId,
                  sessionId: session.id,
                  hevyRoutineId: t.hevyRoutineId,
                  status: 'SYNCED',
                  payloadSnapshot: (saved ? bodyFromHevy(saved) : exercises) as object[],
                  idempotencyKey: randomUUID(),
                  publishedAt: new Date(),
                },
              }),
            ]
          : []),
        // La pestaña Hevy muestra el cambio sin esperar a la próxima sincronización.
        ...(saved
          ? [prisma.hevyRoutine.updateMany({ where: { userId, hevyId: t.hevyRoutineId! }, data: { title: saved.title, hevyUpdatedAt: new Date(saved.updated_at), raw: saved as object } })]
          : []),
      ]);
      report('synced');
    } catch (err) {
      if (err instanceof HevyDisconnected) throw err;
      if (err instanceof HevyRateLimited) report('rate_limited');
      else if (err instanceof HevyHttpError && err.status === 404) report('not_found');
      else {
        console.error('publish failed', err);
        report('error');
      }
    }
  }
  return results;
}
