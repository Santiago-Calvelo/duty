import type { FastifyInstance } from 'fastify';
import { prisma } from '../db';
import { requireSession } from './session';
import { env } from '../env';
import { randomCode, sha256 } from './crypto';
import { syncWeightUnit } from '../hevy/sync';
import { authorizeUrl, exchangeCode, saveTokens } from './hevy';

const CODE_TTL_MS = 60_000;

const toApp = (client: 'web' | undefined, params: Record<string, string>) =>
  `${client === 'web' ? env.webRedirectUrl : env.appRedirectUrl}?${new URLSearchParams(params)}`;

export async function authRoutes(app: FastifyInstance) {
  app.addHook('onRequest', async (req, reply) => {
    const needsHevy = req.url.startsWith('/auth/hevy/start') || req.url.startsWith('/oauth/callback');
    if (needsHevy && !(env.hevyClientId && env.hevyClientSecret)) return reply.code(503).send({ error: 'hevy_not_configured' });
  });

  // 1. La app abre esta URL en el navegador del sistema.
  // shortcut: el state firmado no se ata al navegador (sin cookie); migrar a cookie si se abre a más clientes.
  // ?client=web: al terminar, vuelve a la web en vez del deep link de la app.
  app.get<{ Querystring: { client?: string } }>('/auth/hevy/start', async (req, reply) => {
    const client = req.query.client === 'web' ? 'web' : undefined;
    const state = app.jwt.sign({ sub: randomCode(), typ: 'oauth_state', client }, { expiresIn: '10m' });
    return reply.redirect(authorizeUrl(state));
  });

  // 2. Hevy vuelve aquí con ?code y ?state.
  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>(
    '/oauth/callback',
    async (req, reply) => {
      const { code, state, error } = req.query;
      let client: 'web' | undefined;
      try {
        const s = state ? app.jwt.verify<{ typ: string; client?: 'web' }>(state) : undefined;
        if (s?.typ !== 'oauth_state') throw new Error();
        client = s.client;
      } catch {
        return reply.code(400).send({ error: 'invalid_state' });
      }
      if (error) return reply.redirect(toApp(client, { error }));
      if (!code) return reply.code(400).send({ error: 'missing_code' });

      let tokens;
      try {
        tokens = await exchangeCode(code);
      } catch (err) {
        req.log.error(err, 'Hevy token exchange failed');
        return reply.redirect(toApp(client, { error: 'hevy_exchange_failed' }));
      }
      if (!tokens.user_id) return reply.redirect(toApp(client, { error: 'hevy_exchange_failed' }));

      const user = await prisma.user.upsert({
        where: { hevyUserId: tokens.user_id },
        create: {
          hevyUserId: tokens.user_id,
          username: tokens.username ?? '',
          profilePicUrl: tokens.profile_pic ?? null,
        },
        update: { username: tokens.username ?? '', profilePicUrl: tokens.profile_pic ?? null },
      });
      await saveTokens(user.id, tokens);

      const authCode = randomCode();
      await prisma.authCode.create({
        data: {
          userId: user.id,
          codeHash: sha256(authCode),
          expiresAt: new Date(Date.now() + CODE_TTL_MS),
        },
      });
      return reply.redirect(toApp(client, { code: authCode }));
    },
  );

  // 3. La app canjea el código de un solo uso por el JWT de Duty.
  app.post<{ Body: { code?: string } }>('/auth/exchange', async (req, reply) => {
    const code = req.body?.code;
    if (!code) return reply.code(400).send({ error: 'missing_code' });

    const codeHash = sha256(code);
    // updateMany con usedAt null: dos canjes simultáneos no pueden ganar ambos.
    const claimed = await prisma.authCode.updateMany({
      where: { codeHash, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) return reply.code(401).send({ error: 'invalid_code' });

    const { userId } = await prisma.authCode.findUniqueOrThrow({ where: { codeHash } });
    // shortcut: sesión de 30 días sin refresh; agregar refresh de sesión cuando haga falta.
    const token = app.jwt.sign({ sub: userId, typ: 'session' }, { expiresIn: '30d' });
    return { token };
  });

  // En su propio plugin: el resto de las rutas de este archivo no exige sesión.
  app.register(async (own) => {
    requireSession(own);
    own.get('/me', async (req) => {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: { id: true, username: true, profilePicUrl: true, weightUnit: true } });
      // La primera vez se lee de Hevy; después la actualiza cada sincronización.
      return { ...user, weightUnit: user.weightUnit ?? (await syncWeightUnit(req.userId)) ?? 'kg' };
    });
  });
}
