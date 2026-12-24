import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

// Valores de prueba: se fijan antes de importar el módulo que lee el entorno.
process.env.NODE_ENV = 'test';
process.env.HEVY_CLIENT_ID = 'test-client';
process.env.HEVY_CLIENT_SECRET = 'test-secret';
process.env.PUBLIC_URL = 'http://localhost:3011';

const { buildApp } = await import('../app');
const { prisma } = await import('../db');
const { decrypt, encrypt } = await import('./crypto');
const { getHevyAccessToken, HevyDisconnected, saveTokens } = await import('./hevy');

const HEVY_USER = 'test-hevy-user-auth';
const realFetch = globalThis.fetch;
let refreshCalls = 0;

before(() => {
  // Hevy simulado: intercambio de código y refresh.
  globalThis.fetch = (async (url: string, init: { body: URLSearchParams }) => {
    if (url.includes('/v1/user/info')) return Response.json({ data: { weight_unit: 'lbs' } });
    const grant = init.body.get('grant_type');
    if (grant === 'refresh_token') refreshCalls++;
    const body =
      grant === 'authorization_code'
        ? { access_token: 'acc-1', refresh_token: 'ref-1', expires_in: 3600, user_id: HEVY_USER, username: 'tester', profile_pic: null }
        : { access_token: `acc-${refreshCalls + 1}`, refresh_token: `ref-${refreshCalls + 1}`, expires_in: 3600 };
    return new Response(JSON.stringify(body), { status: 200 });
  }) as unknown as typeof fetch;
});

after(async () => {
  globalThis.fetch = realFetch;
  await prisma.user.deleteMany({ where: { hevyUserId: HEVY_USER } });
  await prisma.$disconnect();
});

test('cifrado: ida y vuelta, y falla si se altera', () => {
  const enc = encrypt('secreto');
  assert.equal(decrypt(enc), 'secreto');
  const bad = Buffer.from(enc, 'base64');
  bad[bad.length - 1] ^= 1;
  assert.throws(() => decrypt(bad.toString('base64')));
});

test('flujo OAuth completo: start, callback, exchange de un solo uso, /me', async () => {
  const app = await buildApp();

  const start = await app.inject('/auth/hevy/start');
  assert.equal(start.statusCode, 302);
  const state = new URL(start.headers.location as string).searchParams.get('state')!;

  assert.equal((await app.inject('/oauth/callback?code=x&state=falso')).statusCode, 400);

  const cb = await app.inject(`/oauth/callback?code=hevy-code&state=${state}`);
  assert.equal(cb.statusCode, 302);
  const appUrl = new URL(cb.headers.location as string);
  assert.equal(appUrl.protocol, 'duty:');
  const code = appUrl.searchParams.get('code')!;

  const ex = await app.inject({ method: 'POST', url: '/auth/exchange', payload: { code } });
  assert.equal(ex.statusCode, 200);
  const { token } = ex.json();

  // El código no se puede reutilizar.
  assert.equal((await app.inject({ method: 'POST', url: '/auth/exchange', payload: { code } })).statusCode, 401);

  const me = await app.inject({ url: '/me', headers: { authorization: `Bearer ${token}` } });
  assert.equal(me.json().username, 'tester');
  assert.equal(me.json().weightUnit, 'lbs'); // la elegida en Hevy
  // Un token de state no vale como sesión.
  assert.equal((await app.inject({ url: '/me', headers: { authorization: `Bearer ${state}` } })).statusCode, 401);

  // Desde la web, el retorno es una URL http (un deep link no se puede seguir en el navegador).
  const webStart = await app.inject('/auth/hevy/start?client=web');
  const webState = new URL(webStart.headers.location as string).searchParams.get('state')!;
  const webCb = await app.inject(`/oauth/callback?code=hevy-code&state=${webState}`);
  assert.equal(new URL(webCb.headers.location as string).origin, 'http://localhost:3010');
  // Si Hevy devuelve error, también vuelve a la web.
  const denied = await app.inject(`/oauth/callback?error=access_denied&state=${webState}`);
  assert.match(denied.headers.location as string, /^http:\/\/localhost:3010\/auth\?error=access_denied/);
  await app.close();
});

test('CORS: acepta el origen web configurado y rechaza otros', async () => {
  const app = await buildApp();
  const preflight = (origin: string) =>
    app.inject({
      method: 'OPTIONS',
      url: '/auth/exchange',
      headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' },
    });
  assert.equal((await preflight('http://localhost:3010')).headers['access-control-allow-origin'], 'http://localhost:3010');
  assert.match(String((await preflight('http://localhost:3010')).headers['access-control-allow-methods']), /PUT.*DELETE/);
  assert.equal((await preflight('http://evil.example')).headers['access-control-allow-origin'], undefined);
  await app.close();
});

test('refresh: usa el token vigente y refresca una sola vez ante llamadas concurrentes', async () => {
  const user = await prisma.user.findUniqueOrThrow({ where: { hevyUserId: HEVY_USER } });
  assert.equal(await getHevyAccessToken(user.id), 'acc-1');
  assert.equal(refreshCalls, 0);

  await prisma.hevyCredential.update({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  const [a, b] = await Promise.all([getHevyAccessToken(user.id), getHevyAccessToken(user.id)]);
  assert.equal(refreshCalls, 1);
  assert.equal(a, b);
});

test('/me: si falla la base responde 500, no una sesión inválida', async () => {
  const app = await buildApp();
  const user = await prisma.user.findUniqueOrThrow({ where: { hevyUserId: HEVY_USER } });
  const { count, findUniqueOrThrow } = prisma.user;
  const down = async () => {
    throw new Error('db down');
  };
  Object.assign(prisma.user, { count: down, findUniqueOrThrow: down });
  const res = await app.inject({ url: '/me', headers: { authorization: `Bearer ${app.jwt.sign({ sub: user.id, typ: 'session' })}` } });
  Object.assign(prisma.user, { count, findUniqueOrThrow });
  assert.equal(res.statusCode, 500);
  await app.close();
});

test('refresh sin respuesta: un rechazo posterior no borra la cuenta y volver a entrar la recupera; a los 7 días sí', async () => {
  const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { hevyUserId: HEVY_USER } });
  const hevyFetch = globalThis.fetch;
  const expire = (data = {}) => prisma.hevyCredential.update({ where: { userId }, data: { expiresAt: new Date(0), ...data } });
  const exists = () => prisma.user.count({ where: { id: userId } });
  const answer = (reply: () => Response) => (globalThis.fetch = (async () => reply()) as unknown as typeof fetch);
  const lost = () => {
    throw new TypeError('fetch failed');
  };
  const rejected = () => Response.json({ error: 'invalid_grant' }, { status: 400 });

  await expire();
  // Dos a la vez: la que esperaba el turno no puede tomar el rechazo como una desconexión.
  let first = true;
  answer(() => (first ? ((first = false), lost()) : rejected()));
  const both = await Promise.allSettled([getHevyAccessToken(userId), getHevyAccessToken(userId)]);
  assert.deepEqual(both.map((r) => r.status), ['rejected', 'rejected']);
  assert.equal(await exists(), 1);
  await assert.rejects(getHevyAccessToken(userId), HevyDisconnected);
  assert.equal(await exists(), 1);

  globalThis.fetch = hevyFetch;
  await saveTokens(userId, { access_token: 'acc-new', refresh_token: 'ref-new', expires_in: 3600 });
  assert.equal(await getHevyAccessToken(userId), 'acc-new');

  // Tras volver a entrar no queda duda: un rechazo sin corte previo borra enseguida. Pasado el plazo, también.
  await expire({ refreshPendingSince: new Date(Date.now() - 6 * 86_400_000) });
  answer(rejected);
  await assert.rejects(getHevyAccessToken(userId), HevyDisconnected);
  assert.equal(await exists(), 1);
  await expire({ refreshPendingSince: new Date(Date.now() - 8 * 86_400_000) });
  await assert.rejects(getHevyAccessToken(userId), HevyDisconnected);
  assert.equal(await exists(), 0);
  globalThis.fetch = hevyFetch;
});
