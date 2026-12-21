import '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; typ: 'session' | 'oauth_state' };
    user: { sub: string; typ: 'session' | 'oauth_state' };
  }
}
