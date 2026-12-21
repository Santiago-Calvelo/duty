import '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; typ: 'session' | 'oauth_state'; client?: 'web' };
    user: { sub: string; typ: 'session' | 'oauth_state' };
  }
}
