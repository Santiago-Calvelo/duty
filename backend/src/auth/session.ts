import type { FastifyRequest } from 'fastify';

/** Id del usuario de la sesión (JWT `typ: session`); lanza si falta o no es una sesión. */
export async function sessionUserId(req: FastifyRequest): Promise<string> {
  const { sub, typ } = await req.jwtVerify<{ sub: string; typ: string }>();
  if (typ !== 'session') throw new Error('not a session token');
  return sub;
}
