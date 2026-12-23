import type { FastifyInstance } from 'fastify';
import { prisma } from '../db';
import { requireSession } from '../auth/session';
import { setsByMuscle } from '../programs/plan';
import { startSync, syncStatus } from './sync';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Forma mínima de lo que Hevy devuelve en una rutina (solo lo que se lee).
export interface HevyRoutineRaw {
  exercises?: {
    index: number;
    title: string;
    exercise_template_id?: string;
    rest_seconds?: number | null;
    superset_id?: number | null;
    pinned_notes?: { content: string }[];
    sets?: {
      index: number;
      type: string;
      reps?: number | null;
      rep_range?: { start: number | null; end: number | null } | null;
      weight_kg?: number | null;
      duration_seconds?: number | null;
      distance_meters?: number | null;
      custom_metric?: number | null;
      rpe?: number | null;
    }[];
  }[];
}

export async function hevyRoutes(app: FastifyInstance) {
  requireSession(app);

  app.post('/sync', async (req, reply) => {
    startSync(req.userId);
    return reply.code(202).send(await syncStatus(req.userId));
  });

  app.get('/sync/status', (req) => syncStatus(req.userId));

  // Paginado siempre: nunca se devuelve la lista completa.
  app.get<{ Querystring: { page?: string; pageSize?: string } }>('/routines', async (req) => {
    const pageSize = Math.min(Math.max(Math.trunc(Number(req.query.pageSize)) || 20, 1), 50);
    const page = Math.max(Math.trunc(Number(req.query.page)) || 1, 1);
    const where = { userId: req.userId, deletedAt: null };
    const [total, rows] = await Promise.all([
      prisma.hevyRoutine.count({ where }),
      prisma.hevyRoutine.findMany({
        where,
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    // Sets de trabajo por músculo principal: con eso la app reparte las rutinas en la semana.
    const exercises = rows.map((r) => (r.raw as unknown as HevyRoutineRaw).exercises ?? []);
    const templates = await prisma.exerciseTemplate.findMany({
      where: { userId: req.userId, hevyId: { in: exercises.flat().flatMap((e) => e.exercise_template_id ?? []) } },
      select: { hevyId: true, primaryMuscleGroup: true },
    });
    const muscleOf = new Map(templates.map((t) => [t.hevyId, t.primaryMuscleGroup]));
    return {
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
      total,
      routines: rows.map((r, i) => ({
        id: r.id,
        title: r.title,
        folderId: r.folderId,
        updatedAt: r.hevyUpdatedAt,
        exerciseCount: exercises[i].length,
        muscles: setsByMuscle(exercises[i].map((e) => ({ muscle: muscleOf.get(e.exercise_template_id ?? '') ?? null, sets: (e.sets ?? []).map((s) => ({ setType: s.type })) }))),
      })),
    };
  });

  // Detalle de una rutina (acotado: un puñado de ejercicios), con descansos y sets.
  app.get<{ Params: { id: string } }>('/routines/:id', async (req, reply) => {
    const row = UUID.test(req.params.id)
      ? await prisma.hevyRoutine.findFirst({ where: { id: req.params.id, userId: req.userId, deletedAt: null } })
      : null;
    if (!row) return reply.code(404).send({ error: 'not_found' });
    const raw = row.raw as unknown as HevyRoutineRaw;
    const templates = await prisma.exerciseTemplate.findMany({
      where: { userId: req.userId, hevyId: { in: (raw.exercises ?? []).flatMap((e) => e.exercise_template_id ?? []) } },
      select: { hevyId: true, raw: true },
    });
    const thumbnails = new Map(templates.map((t) => [t.hevyId, (t.raw as { thumbnail_url?: string | null }).thumbnail_url]));
    return {
      id: row.id,
      title: row.title,
      folderId: row.folderId,
      updatedAt: row.hevyUpdatedAt,
      exercises: (raw.exercises ?? []).map((e) => ({
        index: e.index,
        title: e.title,
        thumbnailUrl: thumbnails.get(e.exercise_template_id ?? '') ?? null,
        restSeconds: e.rest_seconds ?? null,
        supersetId: e.superset_id ?? null,
        notes: (e.pinned_notes ?? []).map((n) => n.content),
        sets: (e.sets ?? []).map((s) => ({
          index: s.index,
          type: s.type,
          reps: s.reps ?? null,
          repRange: s.rep_range?.start != null || s.rep_range?.end != null ? { start: s.rep_range.start ?? null, end: s.rep_range.end ?? null } : null,
          weightKg: s.weight_kg ?? null,
          durationSeconds: s.duration_seconds ?? null,
          distanceMeters: s.distance_meters ?? null,
          rpe: s.rpe ?? null,
        })),
      })),
    };
  });
}
