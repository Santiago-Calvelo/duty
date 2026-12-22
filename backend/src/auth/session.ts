import type { FastifyInstance, FastifyRequest } from 'fastify';
import { prisma } from '../db';

/** Id del usuario de la sesión (JWT `typ: session`); lanza si falta o no es una sesión. */
export async function sessionUserId(req: FastifyRequest): Promise<string> {
  const { sub, typ } = await req.jwtVerify<{ sub: string; typ: string }>();
  if (typ !== 'session') throw new Error('not a session token');
  return sub;
}

/** Exige sesión en todas las rutas del plugin y deja el usuario en `req.userId`. */
export function requireSession(app: FastifyInstance) {
  app.decorateRequest('userId', '');
  app.addHook('onRequest', async (req, reply) => {
    try {
      req.userId = await sessionUserId(req);
    } catch {
      return reply.code(401).send({ error: 'unauthorized' });
    }
    // La cuenta pudo borrarse al revocar el acceso en Hevy, con el JWT aún vigente.
    if (!(await prisma.user.count({ where: { id: req.userId } }))) return reply.code(401).send({ error: 'unauthorized' });
  });
}
