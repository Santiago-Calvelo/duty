import '@fastify/jwt';
import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    /** Usuario de la sesión; lo fija el hook de las rutas autenticadas. */
    userId: string;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; typ: 'session' | 'oauth_state'; client?: 'web' };
    user: { sub: string; typ: 'session' | 'oauth_state' };
  }
}
