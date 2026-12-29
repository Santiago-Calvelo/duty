import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.HEVY_CLIENT_ID = 'test-client';
process.env.HEVY_CLIENT_SECRET = 'test-secret';

const { buildApp } = await import('../app');
const { prisma } = await import('../db');
const { encrypt } = await import('../auth/crypto');
const { retry } = await import('../hevy/client');
const { cooldown } = await import('../hevy/sync');
const { syncWorkouts } = await import('../hevy/workouts');

const HEVY_USER = 'test-hevy-user-programs';
const realFetch = globalThis.fetch;
type App = Awaited<ReturnType<typeof buildApp>>;
let app: App;
let userId: string;
let headers: { authorization: string };
let routineIds: string[] = [];
let failPut: number | null = null;
let revoked = false;
const puts: { id: string; routine: any }[] = [];

const makeRoutine = (id: string, title: string) => ({
  id,
  title,
  folder_id: 7,
  updated_at: '2026-01-10T12:00:00Z',
  exercises: [
    {
      index: 0,
      title: 'Bench Press',
      rest_seconds: 120,
      superset_id: null,
      pinned_notes: [{ id: 'n1', content: 'Elbows tucked' }],
      exercise_template_id: 'tpl-bench',
      sets: [
        { index: 0, type: 'warmup', weight_kg: 40, reps: 12, rep_range: null },
        { index: 1, type: 'normal', weight_kg: 80, reps: null, rep_range: { start: 6, end: 8 } },
        { index: 2, type: 'normal', weight_kg: 80, reps: null, rep_range: { start: 6, end: 8 } },
      ],
    },
    { index: 1, title: 'Plank', rest_seconds: 60, superset_id: null, pinned_notes: [], exercise_template_id: 'tpl-plank', sets: [{ index: 0, type: 'normal', duration_seconds: 60 }] },
  ],
});
let remote: Record<string, any> = {};
let events: object[] = [];
let onEvents = async () => {};

before(async () => {
  await prisma.user.deleteMany({ where: { hevyUserId: { startsWith: HEVY_USER } } });
  userId = (await prisma.user.create({ data: { hevyUserId: HEVY_USER, username: 'planner' } })).id;
  await prisma.hevyCredential.create({ data: { userId, accessTokenEnc: encrypt('acc'), refreshTokenEnc: encrypt('ref'), expiresAt: new Date(Date.now() + 3600_000), scopes: 'test' } });
  await prisma.exerciseTemplate.createMany({
    data: [
      { userId, hevyId: 'tpl-bench', title: 'Bench Press', type: 'weight_reps', primaryMuscleGroup: 'chest', raw: {} },
      { userId, hevyId: 'tpl-plank', title: 'Plank', type: 'duration', raw: {} },
    ],
  });
  remote = { push: makeRoutine('push', 'Push'), pull: makeRoutine('pull', 'Pull') };
  for (const r of Object.values(remote)) {
    routineIds.push((await prisma.hevyRoutine.create({ data: { userId, hevyId: r.id, title: r.title, folderId: 7, hevyUpdatedAt: new Date(r.updated_at), raw: r } })).id);
  }
  retry.baseMs = 1;
  // Hevy simulado: lee y reemplaza rutinas como documenta su API.
  globalThis.fetch = (async (url: string, init: { method?: string; body?: string }) => {
    if (String(url).endsWith('/api/token')) return Response.json({ error: 'invalid_grant' }, { status: 400 });
    if (revoked) return new Response('{}', { status: 401 });
    if (new URL(url).pathname === '/v1/workouts/events') {
      await onEvents();
      return Response.json({ page: 1, page_count: 1, events });
    }
    const id = new URL(url).pathname.split('/').pop()!;
    if (!remote[id]) return Response.json({ error: 'not found' }, { status: 404 });
    if (init.method === 'PUT') {
      if (failPut) return new Response('{}', { status: failPut });
      const { routine } = JSON.parse(init.body!);
      puts.push({ id, routine });
      remote[id] = { ...remote[id], ...routine, updated_at: new Date().toISOString(), exercises: routine.exercises.map((e: object, index: number) => ({ index, title: 'x', ...e })) };
    }
    return Response.json({ routine: remote[id] });
  }) as unknown as typeof fetch;
  app = await buildApp();
  headers = { authorization: `Bearer ${app.jwt.sign({ sub: userId, typ: 'session' })}` };
});

after(async () => {
  globalThis.fetch = realFetch;
  await app.close();
  await prisma.user.deleteMany({ where: { hevyUserId: { startsWith: HEVY_USER } } });
  await prisma.$disconnect();
});

const progression = { stepKg: 2.5, rirStart: 3, rirEnd: 1, deload: true, deloadLoadPct: 10, deloadSetsPct: 50 };
const payload = () => ({
  name: 'Hypertrophy',
  startDate: '2026-12-21',
  mesocycles: [
    { name: 'Accumulation', weeks: 4, progression },
    { name: 'Strength', weeks: 2, progression: { ...progression, deload: false } },
  ],
  routines: [
    { routineId: routineIds[0], days: [1, 4] },
    { routineId: routineIds[1], days: [2] },
  ],
});
const call = async (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: object, h = headers) => {
  const res = await app.inject({ method, url, headers: h, ...(body && { payload: body }) });
  return { status: res.statusCode, body: res.json() };
};
let id: string;
let push: any;
const publish = (week: number, overwrite?: string[]) => call('POST', `/programs/${id}/publish`, { week, overwrite });
const statuses = (r: { body: { results: { title: string; status: string }[] } }) => Object.fromEntries(r.body.results.map((x) => [x.title, x.status]));

test('crea el programa y planifica todas las semanas', async () => {
  const preview = await call('POST', '/programs/preview', payload());
  assert.deepEqual(preview.body.weeks.map((w: any) => [w.mesocycle, w.deload, w.plannedSets]), [[0, false, 9], [0, false, 9], [0, false, 9], [0, true, 6], [1, false, 9], [1, false, 9]]);
  assert.equal(await prisma.program.count({ where: { userId } }), 0); // no crea nada
  const created = await call('POST', '/programs', payload());
  assert.equal(created.status, 201);
  id = created.body.id;
  const { body } = await call('GET', `/programs/${id}`);
  assert.equal(body.startDate, '2026-12-21');
  assert.deepEqual(body.weeks.map((w: any) => w.plannedSets), [9, 9, 9, 6, 9, 9]); // plancha incluida, calentamiento no
  assert.deepEqual(body.weeks[3].muscles, [{ muscle: 'chest', sets: 3 }, { muscle: 'other', sets: 3 }]);
  assert.equal(body.weeks[0].tonnageKg, 80 * 7 * 2 * 3); // Push dos días y Pull uno
  assert.equal(body.weeks[0].pctAvg, 78.8); // 80 kg de un 1RM estimado de 101,5; la plancha no cuenta
  assert.deepEqual(body.weeks.map((w: any) => w.deload), [false, false, false, true, false, false]);
  assert.deepEqual(body.weeks[0].sessions.map((s: any) => [s.day, s.title]), [[1, 'Push'], [2, 'Pull'], [4, 'Push']]);
  push = body.routines.find((r: any) => r.title === 'Push');
  assert.equal(push.published, null);
  assert.equal((await call('GET', '/programs')).body.programs[0].mesocycles.length, 2);

  const session = (await call('GET', `/programs/${id}/sessions/${body.weeks[2].sessions[0].id}`)).body;
  assert.equal(session.week, 3);
  assert.deepEqual(session.exercises[0].sets.map((s: any) => [s.type, s.weightKg, s.rir]), [['warmup', 40, null], ['normal', 82.5, 1], ['normal', 82.5, 1]]);
  assert.equal(session.exercises[1].sets[0].durationSeconds, 60);
});

test('rechaza entradas inválidas y rutinas ajenas', async () => {
  const p = payload();
  assert.equal((await call('POST', '/programs', { ...p, name: '  ' })).status, 400);
  assert.equal((await call('POST', '/programs', { ...p, routines: [p.routines[0], p.routines[0]] })).body.error, 'duplicated_routine');
  const other = await prisma.user.create({ data: { hevyUserId: `${HEVY_USER}-other`, username: 'other' } });
  const theirs = { authorization: `Bearer ${app.jwt.sign({ sub: other.id, typ: 'session' })}` };
  assert.equal((await call('POST', '/programs', p, theirs)).status, 409);
  const exercise = `/programs/${id}/routines/${push.id}/exercises/0`;
  assert.equal((await call('GET', `/programs/${id}`, undefined, theirs)).status, 404);
  assert.equal((await call('GET', exercise, undefined, theirs)).status, 404);
  assert.equal((await call('PUT', exercise, { fromWeek: 1, stepKg: 1.25 }, theirs)).status, 404);
  assert.equal((await call('POST', `/programs/${id}/publish`, { week: 1 }, theirs)).status, 404);
  assert.equal((await call('DELETE', `/programs/${id}`, undefined, theirs)).status, 404);
  assert.equal((await app.inject({ url: '/programs' })).statusCode, 401);
  assert.equal(puts.length, 0);
});

test('publica semana a semana sobre la misma rutina', async () => {
  assert.deepEqual(statuses(await publish(1)), { Pull: 'synced', Push: 'synced' });
  assert.deepEqual(statuses(await publish(2)), { Pull: 'synced', Push: 'synced' });
  const sent = puts.findLast((p) => p.id === 'push')!.routine;
  assert.equal(sent.folder_id, 7);
  assert.equal(sent.exercises[0].sets[1].weight_kg, 80);
  assert.deepEqual(sent.exercises[0].pinned_notes, [{ content: 'Elbows tucked' }]);
  assert.equal(sent.exercises[1].sets[0].duration_seconds, 60);
  const { body } = await call('GET', `/programs/${id}`);
  assert.equal(body.routines[0].published.week, 2);
  const cached = await prisma.hevyRoutine.findFirstOrThrow({ where: { userId, hevyId: 'push' } });
  assert.equal((cached.raw as any).exercises[0].sets[1].weight_kg, 80);
});

test('editar un ejercicio cambia todos sus días y marca la semana enviada como desactualizada', async () => {
  const url = `/programs/${id}/routines/${push.id}/exercises/0`;
  assert.equal((await call('PUT', url, { weeks: [{ week: 2, kg: 85, repsMin: 5, repsMax: 5, rir: 1 }] })).body.updated, 2);
  const { weeks } = (await call('GET', url)).body;
  const { targets, block, kind, climb, ...week } = weeks[1];
  assert.deepEqual([targets.length, block, kind, climb], [3, 0, null, 'kg']);
  assert.deepEqual(week, { week: 2, mesocycle: 'Accumulation', deload: false, mode: 'weight', raise: true, sets: 2, kg: 85, repsMin: 5, repsMax: 5, setReps: Array(2).fill({ min: 5, max: 5 }), rir: 1 });
  assert.equal(weeks[2].kg, 82.5);
  const detail = (await call('GET', `/programs/${id}`)).body;
  assert.equal(detail.routines.find((r: any) => r.id === push.id).published.outdated, true);
  assert.equal((await call('PUT', url, { weeks: [{ week: 2, repsMin: 9, repsMax: 5 }] })).status, 400);

  await call('PUT', url, { fromWeek: 2, stepKg: 1.25 });
  assert.equal((await call('PUT', url, { fromWeek: 2, stepKg: 0.5 })).status, 400);
  assert.deepEqual((await call('GET', url)).body.weeks.map((w: any) => w.kg), [80, 85, 86.25, 77.5, 87.5, 88.75]);
});

test('una semana de un vistazo y ajuste rápido', async () => {
  const review = async (week: number) => (await call('GET', `/programs/${id}/weeks/${week}`)).body;
  const first = await review(1);
  assert.deepEqual(first.exercises.map((e: any) => [e.routine, e.title, e.days]), [['Push', 'Bench Press', [1, 4]], ['Push', 'Plank', [1, 4]], ['Pull', 'Bench Press', [2]], ['Pull', 'Plank', [2]]]);
  assert.deepEqual([first.exercises[0].kg, first.exercises[0].previous.kg], [80, 80]); // contra la rutina original
  const third = await review(3);
  assert.deepEqual([third.stepKg, third.exercises[2].previous.kg, third.exercises[2].kg], [2.5, 80, 82.5]);
  assert.equal((await call('GET', `/programs/${id}/weeks/7`)).status, 404);
  const pull = (await call('GET', `/programs/${id}`)).body.routines.find((r: any) => r.title === 'Pull');
  const url = `/programs/${id}/routines/${pull.id}/exercises/0`;
  const kg = async () => (await call('GET', url)).body.weeks.map((w: any) => w.kg);
  const before = await kg();
  assert.equal((await call('PUT', url, { shift: { week: 5, onward: true, kg: 2.5, reps: 0, sets: 0 } })).body.updated, 2);
  assert.deepEqual(await kg(), before.map((n: number, i: number) => (i < 4 ? n : n + 2.5)));
  assert.equal((await call('PUT', url, { shift: { week: 5 } })).status, 400);
});

test('no pisa cambios hechos en Hevy sin permiso; una nota nueva no es un conflicto y se conserva', async () => {
  remote.push.exercises[0].pinned_notes.push({ content: 'Nueva' });
  remote.pull.exercises[0].sets[1].weight_kg = 100;
  const n = puts.length;
  assert.deepEqual(statuses(await publish(3)), { Pull: 'conflict', Push: 'synced' });
  assert.equal(puts.length, n + 1);
  assert.deepEqual(remote.push.exercises[0].pinned_notes.map((x: any) => x.content), ['Elbows tucked', 'Nueva']);
  const pull = (await call('GET', `/programs/${id}`)).body.routines.find((r: any) => r.title === 'Pull');
  assert.equal(pull.published.week, 2);
  assert.deepEqual(statuses(await publish(3, [pull.id])), { Pull: 'synced', Push: 'synced' });
  assert.equal(puts.length, n + 2); // Push ya estaba enviada: no se repite
});

test('un fallo en una rutina no detiene al resto ni pierde el plan', async () => {
  const saved = remote.pull;
  delete remote.pull;
  assert.deepEqual(statuses(await publish(4)), { Pull: 'not_found', Push: 'synced' });
  remote.pull = saved;
  failPut = 500;
  assert.deepEqual(statuses(await publish(5)), { Pull: 'error', Push: 'error' });
  failPut = 429;
  assert.deepEqual(statuses(await publish(5)), { Pull: 'rate_limited', Push: 'rate_limited' });
  failPut = null;
  assert.deepEqual(statuses(await publish(5)), { Pull: 'synced', Push: 'synced' });
});

test('la semana 0 devuelve las rutinas originales, y después se puede volver a publicar', async () => {
  assert.deepEqual(statuses(await publish(0)), { Pull: 'synced', Push: 'synced' });
  assert.equal(remote.push.exercises[0].sets[1].weight_kg, 80);
  assert.deepEqual(remote.push.exercises[0].sets[1].rep_range, { start: 6, end: 8 });
  assert.deepEqual(remote.push.exercises[0].pinned_notes.map((x: any) => x.content), ['Elbows tucked']);
  assert.equal((await call('GET', `/programs/${id}`)).body.routines[0].published, null);
  assert.deepEqual(statuses(await publish(1)), { Pull: 'synced', Push: 'synced' });
});

test('por % de 1RM: se estima desde la rutina y el del usuario vale para todas las rutinas', async () => {
  await publish(0); // sin una semana de otro programa en Hevy, se planifica sobre la rutina guardada
  // Mismo ejercicio con otras reps en la segunda rutina: una sola estimación, y el mismo peso en las dos.
  const pull = await prisma.hevyRoutine.findFirstOrThrow({ where: { id: routineIds[1] } });
  const long = structuredClone(makeRoutine('pull', 'Pull')) as any;
  for (const s of long.exercises[0].sets.slice(1)) Object.assign(s, { reps: 20, rep_range: null });
  await prisma.hevyRoutine.update({ where: { id: pull.id }, data: { raw: long } });
  const p = payload();
  const { body } = await call('POST', '/programs', { ...p, mesocycles: [{ name: 'Peak', weeks: 3, progression: { ...progression, mode: 'percent', deload: false } }] });
  const { routines } = (await call('GET', `/programs/${body.id}`)).body;
  const url = (i: number, position = 0) => `/programs/${body.id}/routines/${routines[i].id}/exercises/${position}`;
  const kg = async (i: number) => (await call('GET', url(i))).body.weeks.map((w: any) => w.kg);
  assert.deepEqual((await call('GET', url(0))).body.oneRepMax, { kg: 101.5, estimated: true });
  assert.deepEqual([await kg(0), await kg(1)], [[70, 75, 80], [70, 75, 80]]);
  assert.equal((await call('PUT', url(0), { fromWeek: 2, oneRepMaxKg: 120 })).status, 200);
  assert.deepEqual((await call('GET', url(1))).body.oneRepMax, { kg: 120, estimated: false });
  assert.deepEqual([await kg(0), await kg(1)], [[70, 90, 95], [70, 90, 95]]);
  assert.equal((await call('PUT', url(0, 1), { fromWeek: 1, oneRepMaxKg: 120 })).body.error, 'no_one_rep_max');
  await call('DELETE', `/programs/${body.id}`);
});

test('con libras en Hevy, el plan sube en libras y se guarda en kilos', async () => {
  remote.push = makeRoutine('push', 'Push');
  await prisma.hevyRoutine.update({ where: { id: routineIds[0] }, data: { raw: remote.push } });
  await prisma.user.update({ where: { id: userId }, data: { weightUnit: 'lbs' } });
  const type = (weeks: number, sets: number, rir: number) => ({ weeks, sets, rir, pct: 75, reps: 0 });
  const cycle = { normal: type(1, 0, 3), load: type(2, 0, 1), deload: type(1, -1, 4) };
  const body = { ...payload(), mesocycles: [{ name: 'M', weeks: 4, progression: { mode: 'weight', stepKg: 2.268, deloadLoadPct: 10, cycle } }], routines: [payload().routines[0]] };
  const created = await call('POST', '/programs', body);
  assert.equal(created.status, 201);
  const [routine] = (await call('GET', `/programs/${created.body.id}`)).body.routines;
  const weeks = async () => (await call('GET', `/programs/${created.body.id}/routines/${routine.id}/exercises/0`)).body.weeks;
  assert.deepEqual((await weeks()).map((w: any) => w.sets), [2, 2, 2, 1]);
  const lbs = (await weeks()).map((w: any) => Math.round(w.kg / 0.045359237) / 10);
  assert.deepEqual(lbs, [176.4, 180, 185, 165]); // 80 kg de la rutina y, después, múltiplos de 5 lb
  assert.equal((await call('GET', `/programs/${created.body.id}/weeks/2`)).body.stepKg, 2.268);
  await call('DELETE', `/programs/${created.body.id}`);
  await prisma.user.update({ where: { id: userId }, data: { weightUnit: null } });
});

test('un programa por tipos de semana se ve entero y se edita antes de guardarlo', async () => {
  // Crear un plan relee de Hevy: el estado se declara acá. En Pull las series van a 20 reps, así que es accesorio.
  const pull = makeRoutine('pull', 'Pull');
  for (const set of pull.exercises[0].sets.slice(1)) Object.assign(set, { reps: 20, rep_range: null });
  for (const [i, r] of [makeRoutine('push', 'Push'), pull].entries()) {
    remote[r.id] = r;
    await prisma.hevyRoutine.update({ where: { id: routineIds[i] }, data: { raw: r } });
  }
  const type = (weeks: number, setsPct: number, rir: number, pct: number) => ({ weeks, setsPct, rir, pct });
  const cycle = { normal: type(1, 100, 3, 75), load: { ...type(2, 150, 1, 80), pctStep: 2.5, reps: 1 }, deload: { ...type(1, 50, 4, 65), reps: -2 } };
  const body = {
    ...payload(),
    mesocycles: [{ name: 'Mesocycle 1', weeks: 4, progression: { mode: 'reps', stepKg: 2.5, deloadLoadPct: 10, cycle } }],
    edits: [{ routineId: routineIds[0], position: 0, week: 2, onward: true, kg: 90 }],
  };
  const preview = (await call('POST', '/programs/preview', body)).body;
  assert.deepEqual(preview.weeks.map((w: any) => [w.kind, w.plannedSets]), [['normal', 9], ['load', 11], ['load', 11], ['deload', 6]]);
  const [bench, plank] = preview.exercises;
  assert.deepEqual([bench.title, bench.weeks.map((w: any) => w.kg), bench.planned.map((w: any) => w.kg)], ['Bench Press', [80, 90, 90, 90], [80, 80, 80, 80]]);
  assert.deepEqual([plank.title, plank.planned], ['Plank', null]);
  const created = await call('POST', '/programs', body);
  const saved = (await call('GET', `/programs/${created.body.id}/weeks/2`)).body.exercises;
  assert.deepEqual(saved.filter((e: any) => e.title === 'Bench Press').map((e: any) => [e.routine, e.kg]).sort(), [['Pull', 80], ['Push', 90]]);
  assert.deepEqual([bench.accessory, plank.accessory], [false, true]);
  const bySplit = { ...body, edits: [], routines: [{ ...body.routines[0], accessories: [0, 1] }, body.routines[1]] };
  const tagged = (await call('POST', '/programs/preview', bySplit)).body.exercises[0];
  assert.deepEqual([tagged.accessory, tagged.weeks.map((w: any) => w.repsMin)], [true, [6, 6, 6, 4]]);
  // Cambiar el salto o el 1RM después usa la etiqueta y las reglas del programa.
  const detail = (await call('GET', `/programs/${created.body.id}`)).body;
  const url = `/programs/${created.body.id}/routines/${detail.routines.find((r: any) => r.title === 'Push').id}/exercises/0`;
  assert.equal((await call('PUT', url, { fromWeek: 1, stepKg: 1.25 })).status, 200);
  assert.deepEqual((await call('GET', url)).body.weeks.map((w: any) => [w.kg, w.repsMin]), [[80, 6], [80, 7], [80, 8], [80, 4]]);
  // Una app anterior no manda las reps de la carga: valen las que sumaba el modo.
  const { reps: _, ...oldLoad } = cycle.load;
  const older = await call('POST', '/programs/preview', { ...body, edits: [], mesocycles: [{ ...body.mesocycles[0], progression: { ...body.mesocycles[0].progression, cycle: { ...cycle, load: oldLoad } } }] });
  assert.deepEqual(older.body.exercises[0].weeks.map((w: any) => w.repsMin), [6, 7, 8, 4]);
  assert.equal((await call('POST', '/programs', { ...body, mesocycles: [{ ...body.mesocycles[0], weeks: 5 }] })).body.error, 'weeks_mismatch');
  await call('DELETE', `/programs/${created.body.id}`);
});

test('editar por tipo de semana: se ve antes, se prueba sin guardar y se guarda', async () => {
  const rir = { rir: 2, pct: 75 };
  const cycle = { normal: { weeks: 1, sets: 0, reps: 0, ...rir }, load: { weeks: 2, sets: 0, reps: 1, pctStep: 0, ...rir }, deload: { weeks: 1, sets: -1, reps: -2, ...rir } };
  const block = { weeks: 4, progression: { mode: 'reps', stepKg: 1, deloadLoadPct: 10, cycle } };
  const body: any = { ...payload(), mesocycles: [{ name: 'M1', ...block }, { name: 'M2', ...block }] };
  const plain = (await call('POST', '/programs/preview', body)).body.exercises[0];
  assert.deepEqual([plain.climbs[1], plain.plannedTargets, plain.targets.length], ['reps', null, 8]);
  const heavier = (sets: any[], kg: number) => sets.map((s) => (s.setType === 'warmup' ? s : { ...s, kg }));
  const edit = { routineId: plain.routineId, position: 0, week: 2, onward: false, kind: { sets: heavier(plain.targets[1], 100), step: { reps: 2 } } };
  const edited = (await call('POST', '/programs/preview', { ...body, edits: [edit] })).body.exercises[0];
  assert.deepEqual(edited.weeks.map((w: any) => w.kg).slice(1, 4), [100, 100, plain.weeks[3].kg]);
  assert.equal(edited.weeks[2].repsMin, edited.weeks[1].repsMin + 2);
  assert.deepEqual(edited.plannedTargets, plain.targets);
  for (const kind of [{ sets: [] }, { sets: [{ ...plain.targets[1].at(-1), setType: 'warmup' }] }, { sets: [{ ...plain.targets[1].at(-1), repsMin: 9, repsMax: 3 }] }, { sets: plain.targets[1], step: { kg: 1, reps: 1 } }])
    assert.equal((await call('POST', '/programs/preview', { ...body, edits: [{ ...edit, kind }] })).status, 400);

  // Un RIR con decimales vale también al editar después una sola semana.
  const byWeek = { routineId: plain.routineId, position: 0, week: 2, onward: false, rir: 1.5 };
  assert.equal((await call('POST', '/programs/preview', { ...body, edits: [edit, byWeek] })).body.exercises[0].weeks[1].rir, 1.5);
  // En un mesociclo por %, un complementario sube por reps: vale el salto en reps.
  const percent = { ...block.progression, mode: 'percent' };
  const byPercent = { ...body, mesocycles: [{ name: 'M1', ...block, progression: percent }], routines: body.routines.map((r: any) => ({ ...r, accessories: [0] })) };
  const accessory = (await call('POST', '/programs/preview', { ...byPercent, edits: [edit] })).body.exercises[0];
  assert.deepEqual([accessory.climbs[1], accessory.weeks[2].repsMin - accessory.weeks[1].repsMin], ['reps', 2]);

  const created = await call('POST', '/programs', { ...body, edits: [edit] });
  const detail = (await call('GET', `/programs/${created.body.id}`)).body;
  const url = `/programs/${created.body.id}/routines/${detail.routines.find((r: any) => r.title === 'Push').id}/exercises/0`;
  const saved = (await call('GET', url)).body;
  assert.deepEqual(saved.weeks.map((w: any) => w.targets), edited.targets);
  assert.deepEqual([saved.weeks[5].kind, saved.weeks[5].block, saved.weeks[5].climb], ['load', 1, 'reps']);

  const kinds = [{ week: 2, onward: true, kind: { sets: heavier(saved.weeks[1].targets, 110) } }];
  const tried = await call('PUT', url, { kinds, dryRun: true });
  assert.deepEqual((await call('GET', url)).body, saved);
  assert.equal((await call('PUT', url, { kinds })).status, 200);
  const after = (await call('GET', url)).body;
  assert.deepEqual(after, tried.body);
  assert.deepEqual([1, 2, 5].map((i) => after.weeks[i].kg - saved.weeks[i].kg), [10, 10, 10]);
  // Guardar lo mismo no cambia ninguna semana: lo enviado a Hevy sigue al día.
  assert.equal((await call('PUT', url, { kinds: [{ week: 2, onward: true, kind: { sets: after.weeks[1].targets } }] })).body.updated, 0);
  await call('DELETE', `/programs/${created.body.id}`);
});

test('un programa del tamaño máximo cabe en una petición', async () => {
  const p = payload();
  const big = await call('POST', '/programs', { ...p, mesocycles: Array.from({ length: 8 }, () => ({ name: 'B', weeks: 16, progression })), routines: routineIds.map((routineId) => ({ routineId, days: [1, 2, 3, 4, 5, 6, 7] })) });
  assert.equal(big.status, 201);
  assert.equal((await call('DELETE', `/programs/${big.body.id}`)).status, 200);
  assert.equal(await prisma.microcycle.count({ where: { userId } }), 6);
});

test('analysis: guarda los entrenos de las rutinas del programa, refleja bajas y los borra con él', async () => {
  cooldown.ms = 0;
  // Una rutina que solo usa este programa: al borrarlo, sus entrenos quedan huérfanos.
  remote.legs = makeRoutine('legs', 'Legs');
  const legs = await prisma.hevyRoutine.create({ data: { userId, hevyId: 'legs', title: 'Legs', hevyUpdatedAt: new Date(), raw: remote.legs } });
  const created = await call('POST', '/programs', { ...payload(), routines: [{ routineId: legs.id, days: [3] }] });
  const workout = (wid: string, routine_id: string | null, kg: number, day: string) => ({
    type: 'updated',
    workout: { id: wid, title: 'Push', routine_id, start_time: `${day}T12:00:00Z`, updated_at: `${day}T13:00:00Z`, exercises: [{ title: 'Bench Press', exercise_template_id: 'tpl-bench', sets: [{ type: 'normal', weight_kg: kg, reps: 6 }] }] },
  });
  events = [workout('w1', 'legs', 80, '2026-12-22'), workout('w2', 'legs', 85, '2026-12-29'), workout('free', null, 200, '2026-12-23')];
  const url = `/programs/${created.body.id}/analysis?utcOffset=180`;
  assert.equal((await call('GET', url)).body.workouts, 0); // ver el análisis no lee Hevy
  await syncWorkouts(userId);
  const first = await call('GET', url);
  assert.deepEqual([first.status, first.body.workouts, first.body.records.length, first.body.lifts[0].pct], [200, 2, 1, 6]);
  const bench = first.body.exercises.find((e: any) => e.exerciseId === 'tpl-bench');
  assert.deepEqual([bench.title, bench.weeks[0].planned.sets, bench.weeks[0].done.sets, bench.weeks[1].record], ['Bench Press', 2, 1, { kg: 85, reps: 6 }]);
  assert.deepEqual([first.body.plannedWorkouts[0], first.body.weekWorkouts.slice(0, 2)], [1, [1, 1]]);
  // Recién creado y sincronizado: las dos cosas pasaron en la semana de hoy.
  assert.deepEqual([first.body.firstWeek, first.body.syncedWeek].map((n) => Number.isInteger(n) && n >= 0), [true, true]);
  events = [{ type: 'deleted', id: 'w2' }];
  await syncWorkouts(userId);
  assert.equal((await call('GET', url)).body.workouts, 1);
  await call('DELETE', `/programs/${created.body.id}`);
  assert.equal(await prisma.performedWorkout.count({ where: { userId } }), 0);
});

test('un programa sobre la descarga de otro parte de la rutina original con el peso ganado', async () => {
  const type = (weeks: number, setsPct: number, rir: number, reps: number) => ({ weeks, setsPct, rir, pct: 75, reps });
  const cycle = { normal: type(1, 100, 3, 0), load: { ...type(2, 150, 1, 0), pctStep: 0 }, deload: type(1, 50, 4, -2) };
  remote.solo = makeRoutine('solo', 'Solo');
  remote.solo.exercises[0].exercise_template_id = 'tpl-bench';
  const solo = await prisma.hevyRoutine.create({ data: { userId, hevyId: 'solo', title: 'Solo', hevyUpdatedAt: new Date(), raw: remote.solo } });
  const body = { name: 'A', startDate: '2026-12-21', mesocycles: [{ name: 'M', weeks: 4, progression: { mode: 'reps', stepKg: 2.5, deloadLoadPct: 10, cycle } }], routines: [{ routineId: solo.id, days: [1] }] };
  const detail = async (pid: string) => (await call('GET', `/programs/${pid}`)).body;
  const sets = async (pid: string) => (await detail(pid)).weeks.map((w: any) => w.plannedSets);
  const send = async (pid: string, week: number, overwrite?: string[]) => (await call('POST', `/programs/${pid}/publish`, { week, overwrite })).body.results[0].status;

  const a = (await call('POST', '/programs', body)).body.id;
  const routine = (await detail(a)).routines[0].id;
  await call('PUT', `/programs/${a}/routines/${routine}/exercises/0`, { weeks: [{ week: 3, kg: 90 }, { week: 4, kg: 120 }] });
  assert.deepEqual([await send(a, 3), await send(a, 4)], ['synced', 'synced']); // 4 es la descarga: su peso no cuenta

  const b = (await call('POST', '/programs', { ...body, name: 'B' })).body.id;
  assert.deepEqual(await sets(b), await sets(a));
  const [bench] = (await call('GET', `/programs/${b}/weeks/1`)).body.exercises;
  assert.deepEqual([bench.kg, bench.setReps], [90, Array(2).fill({ min: 6, max: 8 })]);

  assert.equal(await send(b, 1), 'synced'); // lo que hay en Hevy lo puso A: no es un conflicto
  assert.equal((await detail(a)).routines[0].published, null);
  assert.equal(await send(b, 0), 'synced');
  assert.deepEqual(remote.solo.exercises[0].sets.map((x: any) => x.weight_kg), [40, 80, 80]);

  // Si el usuario rearmó la rutina en Hevy, esa es la nueva base.
  assert.equal(await send(b, 2), 'synced');
  remote.solo.exercises.pop();
  const c = (await call('POST', '/programs', { ...body, name: 'C' })).body.id;
  assert.equal((await call('GET', `/programs/${c}/weeks/1`)).body.exercises.length, 1);
  for (const pid of [a, b, c]) await call('DELETE', `/programs/${pid}`);
});

test('dos ediciones a la vez del mismo ejercicio no duplican sets ni se pierden', async () => {
  const url = `/programs/${id}/routines/${push.id}/exercises/0`;
  for (let i = 0; i < 5; i++) {
    const done = await Promise.all([call('PUT', url, { weeks: [{ week: 1, sets: 3, kg: 60 + i }] }), call('PUT', url, { weeks: [{ week: 1, sets: 3, rir: i }] })]);
    assert.deepEqual(done.map((r) => r.status), [200, 200]);
    const [w] = (await call('GET', url)).body.weeks;
    assert.deepEqual([w.sets, w.kg, w.rir], [3, 60 + i, i]);
  }
});

test('un programa creado durante la sync: el tramo se vuelve a leer desde su inicio', async () => {
  events = [];
  let created = '';
  onEvents = async () => {
    onEvents = async () => {};
    created = (await call('POST', '/programs', payload())).body.id;
  };
  const cursor = () => prisma.syncCursor.count({ where: { userId, resource: 'workouts' } });
  await syncWorkouts(userId);
  assert.equal(await cursor(), 0);
  await syncWorkouts(userId);
  assert.equal(await cursor(), 1);
  await call('DELETE', `/programs/${created}`);
});

test('revocar en Hevy borra también los programas', async () => {
  revoked = true;
  assert.equal((await call('POST', '/programs', payload())).status, 401);
  assert.equal(await prisma.user.count({ where: { id: userId } }), 0);
  assert.equal(await prisma.plannedSet.count({ where: { userId } }), 0);
});
