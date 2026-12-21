import type { FastifyInstance } from 'fastify';
import { prisma } from '../db';
import { sessionUserId } from '../auth/session';
import { startSync, syncState } from './sync';

export async function hevyRoutes(app: FastifyInstance) {
  app.decorateRequest('userId', '');
  app.addHook('onRequest', async (req, reply) => {
    try {
      req.userId = await sessionUserId(req);
    } catch {
      return reply.code(401).send({ error: 'unauthorized' });
    }
  });

  app.post('/sync', async (req, reply) => reply.code(202).send(startSync(req.userId).state));

  app.get('/sync/status', async (req) => syncState(req.userId) ?? { status: 'never' });

  // Paginado siempre: nunca se devuelve la lista completa (puede tener cientos de entrenamientos).
  app.get<{ Querystring: { page?: string; pageSize?: string } }>('/workouts', async (req) => {
    const pageSize = Math.min(Math.max(Math.trunc(Number(req.query.pageSize)) || 20, 1), 50);
    const page = Math.max(Math.trunc(Number(req.query.page)) || 1, 1);
    const where = { userId: req.userId, deletedAt: null };
    const [total, rows] = await Promise.all([
      prisma.performedWorkout.count({ where }),
      prisma.performedWorkout.findMany({
        where,
        orderBy: [{ startedAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: { id: true, title: true, startedAt: true, endedAt: true, _count: { select: { exercises: true } } },
      }),
    ]);
    return {
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
      total,
      workouts: rows.map(({ _count, ...w }) => ({ ...w, exerciseCount: _count.exercises })),
    };
  });
}
