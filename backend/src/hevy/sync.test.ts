import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.HEVY_CLIENT_ID = 'test-client';
process.env.HEVY_CLIENT_SECRET = 'test-secret';

const { buildApp } = await import('../app');
const { prisma } = await import('../db');
const { encrypt } = await import('../auth/crypto');
const { purgeDisconnected } = await import('../auth/hevy');
const { createLimiter, retry } = await import('./client');
const { cooldown, refreshRoutines, startSync, syncStatus } = await import('./sync');

const HEVY_USER = 'test-hevy-user-sync';
const realFetch = globalThis.fetch;
let userId: string;
let calls: string[] = [];
let throttle = 0; // respuestas 429 pendientes antes de contestar bien

const routine = (id: string, title: string, rest = 90) => ({
  id,
  title,
  folder_id: null,
  updated_at: '2026-01-10T12:00:00Z',
  created_at: '2026-01-01T12:00:00Z',
  exercises: [
    {
      index: 0,
      title: 'Bench Press',
      rest_seconds: rest,
      superset_id: null,
      pinned_notes: [{ id: 'n1', content: 'Elbows tucked' }],
      exercise_template_id: 'tpl-bench',
      sets: [
        { index: 0, type: 'warmup', weight_kg: 40, reps: 12, rep_range: null },
        { index: 1, type: 'normal', weight_kg: 80, reps: null, rep_range: { start: 6, end: 8 } },
      ],
    },
  ],
});
let remote = [routine('r0', 'Push A')];

before(async () => {
  await prisma.user.deleteMany({ where: { hevyUserId: { startsWith: HEVY_USER } } }); // resto de una corrida fallida
  const user = await prisma.user.create({ data: { hevyUserId: HEVY_USER, username: 'sync-tester' } });
  userId = user.id;
  await prisma.hevyCredential.create({
    data: {
      userId,
      accessTokenEnc: encrypt('acc'),
      refreshTokenEnc: encrypt('ref'),
      expiresAt: new Date(Date.now() + 3600_000),
      scopes: 'test',
    },
  });
  retry.baseMs = 1;
  cooldown.ms = 0; // los tests sincronizan una tras otra; el cooldown tiene su propio test

  // Hevy simulado: catálogo de 1 página y rutinas paginadas de a 10, como la API real.
  globalThis.fetch = (async (url: string, init: { headers: { authorization: string }; signal?: AbortSignal }) => {
    assert.ok(init.signal, 'toda llamada a Hevy tiene tiempo máximo');
    assert.equal(init.headers.authorization, 'Bearer acc');
    const u = new URL(url);
    calls.push(u.pathname + u.search);
    if (throttle > 0) {
      throttle--;
      return new Response('{}', { status: 429 });
    }
    const page = Number(u.searchParams.get('page'));
    if (u.pathname === '/v1/exercise_templates') {
      return Response.json({
        page: 1,
        page_count: 1,
        exercise_templates: [{ id: 'tpl-bench', title: 'Bench Press', type: 'weight_reps', primary_muscle_group: 'chest', is_custom: false, thumbnail_url: 'https://example.com/bench.png' }],
      });
    }
    const size = 10;
    return Response.json({ page, page_count: Math.max(1, Math.ceil(remote.length / size)), routines: remote.slice((page - 1) * size, page * size) });
  }) as unknown as typeof fetch;
});

after(async () => {
  globalThis.fetch = realFetch;
  await prisma.user.deleteMany({ where: { hevyUserId: HEVY_USER } });
  await prisma.$disconnect();
});

const sync = async () => {
  const { state, done } = startSync(userId);
  await done;
  return state;
};

test('importa catálogo y rutinas paginadas, y repetir no duplica', async () => {
  remote = Array.from({ length: 12 }, (_, i) => routine(`r${i}`, `Routine ${String(i).padStart(2, '0')}`));
  const first = await sync();
  assert.equal(first.status, 'idle');
  assert.equal(first.routines, 12);
  assert.equal(await prisma.hevyRoutine.count({ where: { userId } }), 12);
  assert.equal(await prisma.exerciseTemplate.count({ where: { userId } }), 1);
  assert.equal(calls.filter((c) => c.startsWith('/v1/routines?')).length, 2); // 12 rutinas = 2 páginas de 10

  await sync();
  assert.equal(await prisma.hevyRoutine.count({ where: { userId } }), 12);
});

test('una edición actualiza la rutina y una baja en Hevy purga el contenido (RN-57)', async () => {
  remote = remote.filter((r) => r.id !== 'r1').map((r) => (r.id === 'r0' ? routine('r0', 'Routine 00 edited', 120) : r));
  const state = await sync();
  assert.equal(state.status, 'idle');
  const r0 = await prisma.hevyRoutine.findUniqueOrThrow({ where: { userId_hevyId: { userId, hevyId: 'r0' } } });
  assert.equal(r0.title, 'Routine 00 edited');
  const r1 = await prisma.hevyRoutine.findUniqueOrThrow({ where: { userId_hevyId: { userId, hevyId: 'r1' } } });
  assert.ok(r1.deletedAt);
  assert.deepEqual(r1.raw, {});
});

test('un 429 se reintenta; uno persistente deja la sync en rate_limited sin dar de baja nada', async () => {
  throttle = 2;
  assert.equal((await sync()).status, 'idle');

  throttle = 99;
  const state = await sync();
  throttle = 0;
  assert.equal(state.status, 'error');
  assert.equal(state.error, 'rate_limited');
  assert.equal(await prisma.hevyRoutine.count({ where: { userId, deletedAt: null } }), 11); // sin bajas por un error
});

test('el cooldown evita sincronizar de nuevo: el usuario no puede agotar el límite de Hevy', async () => {
  assert.equal((await sync()).status, 'idle'); // sync real (cooldown 0); deja registrada la hora de fin
  assert.ok(calls.length > 0);
  cooldown.ms = 60_000;
  calls = [];
  const again = startSync(userId);
  await again.done;
  assert.equal(calls.length, 0);
  cooldown.ms = 0;
});

test('el estado dice cuánto falta para volver a sincronizar y sobrevive a un reinicio', async () => {
  cooldown.ms = 60_000;
  const status = await syncStatus(userId);
  assert.ok(status.finishedAt && status.waitSeconds > 0 && status.waitSeconds <= 60);
  assert.ok(await prisma.syncCursor.findUnique({ where: { userId_resource: { userId, resource: 'profile' } } }));
  cooldown.ms = 0;
});

test('refreshRoutines: si Hevy no devuelve la rutina, queda la guardada', async () => {
  const row = await prisma.hevyRoutine.findFirstOrThrow({ where: { userId, deletedAt: null } });
  await refreshRoutines(userId, [row.id]); // el Hevy simulado no responde una rutina suelta
  assert.deepEqual((await prisma.hevyRoutine.findUniqueOrThrow({ where: { id: row.id } })).raw, row.raw);
});

test('el limitador espacia las peticiones al pasar el presupuesto', async () => {
  const acquire = createLimiter(2, 100);
  const t0 = Date.now();
  await acquire();
  await acquire();
  await acquire(); // la tercera espera a que salga la primera de la ventana
  assert.ok(Date.now() - t0 >= 95);
});

test('/routines paginado y /routines/:id con descansos y sets; todo exige sesión y es del dueño', async () => {
  const app = await buildApp();
  for (const url of ['/routines', '/routines/x', '/sync/status']) assert.equal((await app.inject({ url })).statusCode, 401);
  assert.equal((await app.inject({ method: 'POST', url: '/sync' })).statusCode, 401);

  const headers = { authorization: `Bearer ${app.jwt.sign({ sub: userId, typ: 'session' })}` };
  const p1 = (await app.inject({ url: '/routines?pageSize=5', headers })).json();
  assert.equal(p1.total, 11); // 12 menos 1 baja
  assert.equal(p1.routines.length, 5);
  assert.equal(p1.pageCount, 3);
  assert.equal(p1.routines[0].exerciseCount, 1);
  assert.equal(p1.routines[0].muscles.length, 1);
  const ids = new Set<string>();
  for (const page of [1, 2, 3]) for (const r of (await app.inject({ url: `/routines?pageSize=5&page=${page}`, headers })).json().routines) ids.add(r.id);
  assert.equal(ids.size, 11); // las páginas no se solapan
  assert.equal((await app.inject({ url: '/routines?pageSize=9999', headers })).json().pageSize, 50); // tope

  const detail = (await app.inject({ url: `/routines/${p1.routines[0].id}`, headers })).json();
  assert.equal(detail.exercises[0].restSeconds, 120);
  assert.equal(detail.exercises[0].thumbnailUrl, 'https://example.com/bench.png');
  assert.deepEqual(detail.exercises[0].notes, ['Elbows tucked']);
  assert.equal(detail.exercises[0].sets[0].type, 'warmup');
  assert.deepEqual(detail.exercises[0].sets[1].repRange, { start: 6, end: 8 });

  assert.equal((await app.inject({ url: '/routines/not-a-uuid', headers })).statusCode, 404);
  const other = await prisma.user.create({ data: { hevyUserId: `${HEVY_USER}-other`, username: 'other' } });
  const otherHeaders = { authorization: `Bearer ${app.jwt.sign({ sub: other.id, typ: 'session' })}` };
  assert.equal((await app.inject({ url: `/routines/${p1.routines[0].id}`, headers: otherHeaders })).statusCode, 404); // no es suyo
  await prisma.user.delete({ where: { id: other.id } });
  await app.close();
});

test('revocar en Hevy borra los datos de esa cuenta; un fallo de Hevy o de nuestras credenciales no', async () => {
  const app = await buildApp();
  const hevyFetch = globalThis.fetch;
  let refresh = { status: 401, body: { error: 'invalid_client' } as object };
  globalThis.fetch = (async (url: string) =>
    String(url).endsWith('/api/token') ? Response.json(refresh.body, { status: refresh.status }) : new Response('{}', { status: 401 })) as unknown as typeof fetch;
  const headers = { authorization: `Bearer ${app.jwt.sign({ sub: userId, typ: 'session' })}` };
  const other = await prisma.user.create({ data: { hevyUserId: `${HEVY_USER}-other`, username: 'other' } });

  await sync();
  refresh = { status: 500, body: {} };
  await sync();
  assert.ok(await prisma.hevyRoutine.count({ where: { userId } }));

  // Un 500 pudo ser un refresh perdido: un rechazo posterior conserva los datos y pide volver a entrar, una sola vez.
  refresh = { status: 400, body: { error: 'invalid_grant' } };
  assert.equal((await sync()).error, 'disconnected');
  assert.ok(await prisma.hevyRoutine.count({ where: { userId } }));
  assert.equal((await app.inject({ url: '/sync/status', headers })).statusCode, 401);
  assert.equal((await app.inject({ url: '/sync/status', headers })).statusCode, 200);
  await prisma.hevyCredential.update({ where: { userId }, data: { refreshPendingSince: null } });

  // Cuenta activa: Hevy rechaza un token que aún no vence.
  refresh = { status: 400, body: { error: 'invalid_grant' } };
  assert.equal((await sync()).status, 'error');
  assert.equal(await prisma.user.count({ where: { id: userId } }), 0);
  assert.equal(await prisma.hevyRoutine.count({ where: { userId } }), 0);
  assert.equal(await prisma.exerciseTemplate.count({ where: { userId } }), 0);
  assert.equal(await prisma.hevyCredential.count({ where: { userId } }), 0);
  assert.equal((await app.inject({ url: '/routines', headers })).statusCode, 401);
  assert.equal((await app.inject({ url: '/me', headers })).statusCode, 401);

  // Cuenta inactiva: la detecta la revisión periódica.
  const cred = { accessTokenEnc: encrypt('acc'), refreshTokenEnc: encrypt('ref'), scopes: 'test' };
  await prisma.hevyCredential.create({ data: { userId: other.id, ...cred, expiresAt: new Date(Date.now() - 3600_000) } });
  await purgeDisconnected();
  assert.equal(await prisma.user.count({ where: { id: other.id } }), 1); // menos de un día sin uso: aún no se revisa
  await prisma.hevyCredential.update({ where: { userId: other.id }, data: { expiresAt: new Date(Date.now() - 25 * 3600_000) } });
  await purgeDisconnected();
  assert.equal(await prisma.user.count({ where: { id: other.id } }), 0);

  globalThis.fetch = hevyFetch;
  await app.close();
});

test('un token rechazado se refresca y la sync sigue', async () => {
  const user = await prisma.user.create({ data: { hevyUserId: HEVY_USER, username: 'sync-tester' } });
  await prisma.hevyCredential.create({
    data: { userId: user.id, accessTokenEnc: encrypt('viejo'), refreshTokenEnc: encrypt('ref'), scopes: 'test', expiresAt: new Date(Date.now() + 3600_000) },
  });
  const hevyFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: { headers: { authorization: string } }) => {
    if (String(url).endsWith('/api/token')) return Response.json({ access_token: 'acc', refresh_token: 'ref-2', expires_in: 3600 });
    return init.headers.authorization === 'Bearer viejo' ? new Response('{}', { status: 401 }) : hevyFetch(url, init as RequestInit);
  }) as unknown as typeof fetch;
  const { state, done } = startSync(user.id);
  await done;
  globalThis.fetch = hevyFetch;
  assert.equal(state.status, 'idle');
});
