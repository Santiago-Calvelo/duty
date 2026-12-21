import Fastify from 'fastify';
import { prisma } from './db';

const app = Fastify({ logger: true });

app.get('/health', async () => {
  await prisma.$queryRaw`SELECT 1`;
  return { status: 'ok' };
});

await app.listen({ port: Number(process.env.PORT ?? 3000), host: '127.0.0.1' });
