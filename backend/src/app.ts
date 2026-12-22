import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { prisma } from './db';
import { env } from './env';
import { authRoutes } from './auth/routes';
import { hevyRoutes } from './hevy/routes';
import { programRoutes } from './programs/routes';

export async function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });
  await app.register(cors, { origin: env.corsOrigins, methods: ['GET', 'POST', 'PUT', 'DELETE'] });
  await app.register(jwt, { secret: env.jwtSecret });

  app.get('/health', async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  });

  await app.register(authRoutes);
  await app.register(hevyRoutes);
  await app.register(programRoutes);
  return app;
}
