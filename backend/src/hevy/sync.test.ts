import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.HEVY_CLIENT_ID = 'test-client';
process.env.HEVY_CLIENT_SECRET = 'test-secret';

const { buildApp } = await import('../app');
const { prisma } = await import('../db');
const { encrypt } = await import('../auth/crypto');
const { createLimiter, retry } = await import('./client');
const { startSync } = await import('./sync');

const HEVY_USER = 'test-hevy-user-sync';
const realFetch = globalThis.fetch;
let userId: string;
let calls: string[] = [];
let isPro = true;
let throttle = 0; // respuestas 429 pendientes antes de contestar bien
let events: unknown[] = []; // /workouts/events (ediciones y bajas)
let remote: ReturnType<typeof workout>[] = []; // /workouts y /workouts/count (cuenta real en Hevy)

const workout = (id: string, updated: string, reps: number, start = '2026-01-10T10:00:00Z') => ({
  id,
  title: `Workout ${id}`,
  start_time: start,
  end_time: '2026-01-10T11:00:00Z',
  updated_at: updated,
  exercises: [
    {
      index: 0,
      title: 'Bench Press',
      exercise_template_id: 'tpl-bench',
      sets: [{ index: 0, type: 'normal', weight_kg: 80, reps, distance_meters: null, duration_seconds: null, rpe: 8 }],
    },
  ],
});

before(async () => {
  await prisma.performedWorkout.deleteMany({ where: { user: { hevyUserId: HEVY_USER } } }); // resto de una corrida fallida
  await prisma.user.deleteMany({ where: { hevyUserId: HEVY_USER } });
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

  // Hevy simulado: catálogo de 1 página y eventos paginados de a 10, como la API real.
  globalThis.fetch = (async (url: string, init: { headers: { authorization: string } }) => {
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
        exercise_templates: [{ id: 'tpl-bench', title: 'Bench Press', type: 'weight_reps', primary_muscle_group: 'chest', is_custom: false }],
      });
    }
    if (u.pathname === '/v1/user/info') return Response.json({ data: { id: 'x', is_pro: isPro } });
    if (u.pathname === '/v1/workouts/count') return Response.json({ workout_count: remote.length });
    const size = 10;
    const [key, rows] = u.pathname === '/v1/workouts' ? ['workouts', remote] : ['events', events];
    return Response.json({ page, page_count: Math.max(1, Math.ceil(rows.length / size)), [key]: rows.slice((page - 1) * size, page * size) });
  }) as unknown as typeof fetch;
});

after(async () => {
  globalThis.fetch = realFetch;
  // Primero los entrenamientos: performed_exercise referencia a exercise_template sin cascada.
  await prisma.performedWorkout.deleteMany({ where: { userId } });
  await prisma.user.deleteMany({ where: { hevyUserId: HEVY_USER } });
  await prisma.$disconnect();
});

const sync = async () => {
  const { state, done } = startSync(userId);
  await done;
  return state;
};

test('importa el catálogo y los entrenamientos paginados, y repetir no duplica (RN-52)', async () => {
  remote = Array.from({ length: 12 }, (_, i) => workout(`w${i}`, '2026-01-10T12:00:00Z', 5));
  const first = await sync();
  assert.equal(first.status, 'idle');
  assert.equal(first.updated, 12);
  assert.equal(await prisma.performedWorkout.count({ where: { userId } }), 12);
  assert.equal(await prisma.exerciseTemplate.count({ where: { userId } }), 1);
  assert.equal(await prisma.performedSet.count({ where: { exercise: { workout: { userId } } } }), 12);

  const second = await sync();
  assert.equal(second.updated, 0); // conteo igual y sin eventos: nada que hacer
  assert.equal(await prisma.performedWorkout.count({ where: { userId } }), 12);
  assert.ok(calls.some((c) => c.includes('since=')), 'la segunda sync usa el cursor');
});

test('un entrenamiento nuevo que no llega por eventos se importa al detectar que el conteo remoto es mayor', async () => {
  remote = [workout('w-new', '2026-02-01T12:00:00Z', 5), ...remote];
  const state = await sync();
  assert.equal(state.updated, 1);
  assert.equal(await prisma.performedWorkout.count({ where: { userId } }), 13);
  remote = remote.slice(1); // se revierte para los demás tests
  await prisma.performedWorkout.deleteMany({ where: { userId, hevyWorkoutId: 'w-new' } });
});

test('una edición reemplaza ejercicios y sets; una baja purga el contenido (RN-57)', async () => {
  remote = remote.filter((w) => w.id !== 'w1'); // Hevy ya no lo lista
  events = [
    { type: 'updated', workout: workout('w0', '2026-01-11T12:00:00Z', 9) },
    { type: 'deleted', id: 'w1', deleted_at: '2026-01-12T12:00:00Z' },
    // evento viejo de un id ya borrado: no debe reanimarlo
    { type: 'updated', workout: workout('w1', '2026-01-10T12:30:00Z', 5) },
  ];
  const state = await sync();
  assert.equal(state.status, 'idle');
  const w0 = await prisma.performedWorkout.findUniqueOrThrow({ where: { userId_hevyWorkoutId: { userId, hevyWorkoutId: 'w0' } }, include: { exercises: { include: { sets: true } } } });
  assert.equal(w0.exercises.length, 1);
  assert.equal(w0.exercises[0].sets[0].reps, 9);

  const w1 = await prisma.performedWorkout.findUniqueOrThrow({ where: { userId_hevyWorkoutId: { userId, hevyWorkoutId: 'w1' } }, include: { exercises: true } });
  assert.ok(w1.deletedAt);
  assert.deepEqual(w1.raw, {});
  assert.equal(w1.exercises.length, 0);
});

test('cuenta gratuita: solo importa los últimos 3 meses y deja de recorrer la lista al salir de la ventana', async () => {
  const day = 86400_000;
  const at = (daysAgo: number) => new Date(Date.now() - daysAgo * day).toISOString();
  const saved = remote;
  isPro = false;
  // 12 recientes (más nuevo primero) y 25 antiguos: la lista es de 4 páginas, pero solo hacen falta 2.
  remote = [
    ...Array.from({ length: 12 }, (_, i) => workout(`f-new-${i}`, at(1), 5, at(5 + i))),
    ...Array.from({ length: 25 }, (_, i) => workout(`f-old-${i}`, at(1), 5, at(200 + i))),
  ];
  events = [];
  calls = [];
  const state = await sync();
  isPro = true;
  assert.equal(state.status, 'idle');
  assert.equal(await prisma.performedWorkout.count({ where: { userId, hevyWorkoutId: { startsWith: 'f-new-' } } }), 12);
  assert.equal(await prisma.performedWorkout.count({ where: { userId, hevyWorkoutId: { startsWith: 'f-old-' } } }), 0);
  assert.equal(calls.filter((c) => c.startsWith('/v1/workouts?')).length, 2);
  await prisma.performedWorkout.deleteMany({ where: { userId, hevyWorkoutId: { startsWith: 'f-new-' } } });
  remote = saved;
});

test('un 429 se reintenta y no marca la sync como fallida', async () => {
  events = [];
  throttle = 2; // 429 en la primera petición (catálogo)
  const state = await sync();
  assert.equal(state.status, 'idle');
});

test('un 429 persistente deja la sync en rate_limited y no mueve el cursor', async () => {
  const before = await prisma.syncCursor.findUniqueOrThrow({ where: { userId_resource: { userId, resource: 'workout_events' } } });
  throttle = 99;
  const state = await sync();
  throttle = 0;
  assert.equal(state.status, 'error');
  assert.equal(state.error, 'rate_limited');
  const after = await prisma.syncCursor.findUniqueOrThrow({ where: { userId_resource: { userId, resource: 'workout_events' } } });
  assert.equal(after.cursor, before.cursor);
});

test('el limitador espacia las peticiones al pasar el presupuesto', async () => {
  const acquire = createLimiter(2, 100);
  const t0 = Date.now();
  await acquire();
  await acquire();
  await acquire(); // la tercera espera a que salga la primera de la ventana
  assert.ok(Date.now() - t0 >= 95);
});

test('/sync y /workouts exigen sesión y devuelven lo importado', async () => {
  const app = await buildApp();
  assert.equal((await app.inject({ method: 'POST', url: '/sync' })).statusCode, 401);
  const token = app.jwt.sign({ sub: userId, typ: 'session' });
  const headers = { authorization: `Bearer ${token}` };
  const list = (await app.inject({ url: '/workouts?pageSize=5', headers })).json();
  assert.equal(list.total, 11); // 12 importados menos 1 baja
  assert.equal(list.workouts.length, 5);
  assert.equal(list.pageCount, 3);
  assert.equal(list.workouts[0].exerciseCount, 1);
  const last = (await app.inject({ url: '/workouts?pageSize=5&page=3', headers })).json();
  assert.equal(last.workouts.length, 1);
  const ids = new Set([...list.workouts, ...(await app.inject({ url: '/workouts?pageSize=5&page=2', headers })).json().workouts, ...last.workouts].map((w: { id: string }) => w.id));
  assert.equal(ids.size, 11); // las páginas no se solapan
  assert.equal((await app.inject({ url: '/workouts?pageSize=9999', headers })).json().pageSize, 50); // tope
  assert.equal((await app.inject({ url: '/workouts' })).statusCode, 401);
  const status = (await app.inject({ url: '/sync/status', headers })).json();
  assert.equal(status.status, 'error'); // quedó el rate_limited del test anterior
  await app.close();
});
