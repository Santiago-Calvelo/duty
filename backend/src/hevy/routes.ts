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

  app.get<{ Querystring: { limit?: string } }>('/workouts', async (req) => {
    const take = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const where = { userId: req.userId, deletedAt: null };
    const [total, rows] = await Promise.all([
      prisma.performedWorkout.count({ where }),
      prisma.performedWorkout.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        take,
        select: { id: true, title: true, startedAt: true, endedAt: true, _count: { select: { exercises: true } } },
      }),
    ]);
    return { total, workouts: rows.map(({ _count, ...w }) => ({ ...w, exerciseCount: _count.exercises })) };
  });
}
