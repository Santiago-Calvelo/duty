import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { prisma } from './db';
import { env } from './env';
import { authRoutes } from './auth/routes';

export async function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });
  await app.register(cors, { origin: env.corsOrigins });
  await app.register(jwt, { secret: env.jwtSecret });

  app.get('/health', async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  });

  await app.register(authRoutes);
  return app;
}
