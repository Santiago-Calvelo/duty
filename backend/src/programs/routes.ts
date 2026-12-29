import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/session';
import { prisma } from '../db';
import type { Prisma } from '../generated/prisma/client';
import type { HevyRoutineRaw } from '../hevy/routes';
import { accessoryByDefault, applyEdit, applyKind, applyPlanEdits, averagePct, climbUnit, estimateOneRepMax, hasWeekTypes, isWork, planExercise, plateKg, raises, repercent, restep, retarget, rulesByTag, rulesFor, setsByMuscle, setsFromHevy, setTarget, shiftWeeks, summarize, tonnage, usesOneRepMax, weekRules, withReachedLoads, type Block, type HevyExerciseBody, type KindEdit, type PlanEdit, type PlanSet, type Progression, type WeightUnit, type WeekEdit, type WeekRule, type WeekShift } from './plan';
import { PUBLISHED, publishWeek, type RoutineContent } from './publish';
import { refreshRoutines } from '../hevy/sync';
import { dropOrphanWorkouts, forgetWorkoutCursor, workoutsSyncedAt, type HevyWorkoutRaw } from '../hevy/workouts';
import { analyze } from './analysis';

const uuid = { type: 'string', format: 'uuid' } as const;
const int = (minimum: number, maximum: number) => ({ type: 'integer', minimum, maximum }) as const;
const num = (minimum: number, maximum: number) => ({ type: 'number', minimum, maximum }) as const;
const orNull = <T extends { type: string }>(s: T) => ({ ...s, type: [s.type, 'null'] });

// Lo que no traía un programa creado antes de tener varios modos de progresión.
const PROGRESSION = { mode: 'weight', stepReps: 1, stepWeeks: 2, pctStart: 70, pctEnd: 80, mainOnly: false, setsStartPct: 100, setsEndPct: 100 } as const;

const weekType = {
  type: 'object',
  required: ['weeks', 'rir', 'pct'],
  // `setsPct`: lo mandan las versiones de la app anteriores a `sets`.
  anyOf: [{ required: ['sets'] }, { required: ['setsPct'] }],
  properties: { weeks: int(0, 16), sets: int(-10, 10), setsPct: num(10, 200), rir: int(0, 10), pct: num(30, 100), reps: int(-10, 10), pctStep: { ...num(0, 10), default: 0 } },
} as const;

// Los sets de un tipo de semana en un mesociclo, y lo que suma cada semana después de la primera.
const kindSets = {
  type: 'object',
  required: ['sets'],
  properties: {
    sets: {
      type: 'array',
      minItems: 1,
      maxItems: 40,
      contains: { type: 'object', required: ['setType'], properties: { setType: { not: { const: 'warmup' } } } },
      items: {
        type: 'object',
        required: ['setType', 'kg', 'repsMin', 'repsMax', 'rir', 'durationSeconds', 'distanceMeters', 'customMetric'],
        additionalProperties: false,
        properties: {
          setType: { type: 'string', minLength: 1, maxLength: 30 },
          kg: orNull(num(0, 1000)),
          repsMin: orNull(int(0, 500)),
          repsMax: orNull(int(0, 500)),
          rir: orNull(num(0, 10)),
          durationSeconds: orNull(int(0, 86_400)),
          distanceMeters: orNull(num(0, 1e6)),
          customMetric: orNull(num(0, 1e6)),
        },
      },
    },
    step: { type: 'object', minProperties: 1, maxProperties: 1, additionalProperties: false, properties: { kg: num(0, 50), reps: int(0, 10), pct: num(0, 10) } },
  },
} as const;
const badReps = (sets: { repsMin?: number | null; repsMax?: number | null }[]) => sets.some((s) => s.repsMin != null && s.repsMax != null && s.repsMin > s.repsMax);

const createBody = {
  type: 'object',
  required: ['name', 'startDate', 'mesocycles', 'routines'],
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 80, pattern: '\\S' },
    objective: { type: 'string', maxLength: 500 },
    startDate: { type: 'string', format: 'date' },
    mesocycles: {
      type: 'array',
      minItems: 1,
      maxItems: 13,
      items: {
        type: 'object',
        required: ['name', 'weeks', 'progression'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 80, pattern: '\\S' },
          weeks: int(1, 16),
          progression: {
            type: 'object',
            required: ['stepKg', 'deloadLoadPct'],
            anyOf: [{ required: ['cycle'] }, { required: ['rirStart', 'rirEnd', 'deload', 'deloadSetsPct'] }],
            properties: {
              mode: { type: 'string', enum: ['weight', 'reps', 'percent', 'hold'], default: PROGRESSION.mode },
              stepKg: num(1, 50),
              stepReps: { ...int(1, 10), default: PROGRESSION.stepReps },
              stepWeeks: { ...int(1, 8), default: PROGRESSION.stepWeeks },
              pctStart: { ...num(30, 100), default: PROGRESSION.pctStart },
              pctEnd: { ...num(30, 100), default: PROGRESSION.pctEnd },
              mainOnly: { type: 'boolean', default: PROGRESSION.mainOnly },
              setsStartPct: { ...num(20, 200), default: PROGRESSION.setsStartPct },
              setsEndPct: { ...num(20, 200), default: PROGRESSION.setsEndPct },
              rirStart: int(0, 10),
              rirEnd: int(0, 10),
              deload: { type: 'boolean' },
              deloadLoadPct: num(0, 90),
              deloadSetsPct: num(0, 90),
              cycle: { type: 'object', required: ['normal', 'load', 'deload'], properties: { normal: weekType, load: weekType, deload: weekType, accessories: { type: 'string', enum: ['same', 'reps'] } } },
            },
          },
        },
      },
    },
    routines: {
      type: 'array',
      minItems: 1,
      maxItems: 14,
      items: { type: 'object', required: ['routineId', 'days'], properties: { routineId: uuid, accessories: { type: 'array', maxItems: 200, uniqueItems: true, items: int(0, 200) }, days: { type: 'array', minItems: 1, maxItems: 7, uniqueItems: true, items: int(1, 7) } } },
    },
    // Cambios a mano sobre la propuesta, en el orden en que se hicieron.
    edits: {
      type: 'array',
      maxItems: 2000,
      items: {
        type: 'object',
        required: ['routineId', 'position', 'week', 'onward'],
        properties: { routineId: uuid, position: int(0, 200), week: int(1, 128), onward: { type: 'boolean' }, kg: num(0, 1000), reps: int(1, 500), repsMax: int(1, 500), sets: int(1, 20), rir: num(0, 10), reset: { type: 'boolean' }, kind: kindSets },
      },
    },
  },
} as const;

interface CreateBody {
  name: string;
  objective?: string;
  startDate: string;
  mesocycles: { name: string; weeks: number; progression: Progression }[];
  /** `accessories`: posiciones de los ejercicios complementarios; sin él, los que propone DUTY. */
  routines: { routineId: string; days: number[]; accessories?: number[] }[];
  edits?: (PlanEdit & { routineId: string; position: number })[];
}

const editBody = {
  type: 'object',
  oneOf: [{ required: ['weeks'] }, { required: ['fromWeek', 'stepKg'] }, { required: ['fromWeek', 'oneRepMaxKg'] }, { required: ['shift'] }, { required: ['kinds'] }],
  properties: {
    kinds: { type: 'array', minItems: 1, maxItems: 200, items: { type: 'object', required: ['week', 'onward', 'kind'], properties: { week: int(1, 128), onward: { type: 'boolean' }, kind: kindSets } } },
    // Con `kinds`: devuelve cómo quedaría, sin guardar.
    dryRun: { type: 'boolean' },
    fromWeek: int(1, 128),
    stepKg: num(1, 50),
    oneRepMaxKg: num(1, 1000),
    shift: {
      type: 'object',
      required: ['week', 'onward', 'kg', 'reps', 'sets'],
      properties: { week: int(1, 128), onward: { type: 'boolean' }, kg: num(-1000, 1000), reps: int(-500, 500), repsTop: int(-500, 500), sets: int(-20, 20) },
    },
    weeks: {
      type: 'array',
      maxItems: 128,
      items: {
        type: 'object',
        required: ['week'],
        properties: { week: int(1, 128), sets: int(1, 20), kg: orNull(num(0, 1000)), repsMin: orNull(int(0, 500)), repsMax: orNull(int(0, 500)), rir: orNull(num(0, 10)) },
      },
    },
  },
} as const;

const idParams = { type: 'object', properties: { id: uuid, sessionId: uuid, routineId: uuid, position: int(0, 200) } } as const;

const weekParams = { type: 'object', properties: { id: uuid, week: int(1, 128) } } as const;

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
const withBlocks = { user: { select: { weightUnit: true } }, macrocycles: { include: { mesocycles: { orderBy: { ordinal: 'asc' } } } } } as const;
type ProgramRow = { user: { weightUnit: string | null }; macrocycles: { startDate: Date | null; mesocycles: { phase: string; weeks: number; progression: unknown }[] }[] };
// Un programa tiene un solo macrociclo por ahora.
const blocksOf = (p: ProgramRow): Block[] => p.macrocycles[0].mesocycles.map((m) => ({ weeks: m.weeks, progression: { ...PROGRESSION, ...(m.progression as Progression), unit: p.user.weightUnit as WeightUnit } }));
const summary = (p: ProgramRow & { id: string; name: string; objective: string | null }) => ({
  id: p.id,
  name: p.name,
  objective: p.objective,
  startDate: day(p.macrocycles[0].startDate),
  mesocycles: p.macrocycles[0].mesocycles.map((m) => ({ name: m.phase, weeks: m.weeks, progression: { ...PROGRESSION, ...(m.progression as Progression) } })),
});

const setRow = (userId: string, exerciseId: string) => (s: PlanSet, position: number) => ({
  userId,
  exerciseId,
  position,
  setType: s.setType,
  repsMin: s.repsMin,
  repsMax: s.repsMax,
  loadKind: s.loadValue == null ? null : ('ABSOLUTE' as const),
  loadValue: s.loadValue,
  rir: s.rir,
  durationSeconds: s.durationSeconds,
  distanceMeters: s.distanceMeters,
  customMetric: s.customMetric,
});

/** 1RM de un ejercicio: el que escribió el usuario o una estimación, una sola para todas las rutinas del programa que lo tienen. */
function oneRepMaxOf(template: { hevyId: string; type: string | null; oneRepMaxKg: number | null }, routines: HevyRoutineRaw[]) {
  const own = routines.flatMap((r) => r.exercises ?? []).filter((e) => e.exercise_template_id === template.hevyId);
  const estimated = estimateOneRepMax(own.flatMap(setsFromHevy), template.type);
  return { kg: usesOneRepMax(template.type) ? (template.oneRepMaxKg ?? estimated) : null, estimated: template.oneRepMaxKg == null };
}

/** Programas: planifica las rutinas de Hevy por mesociclos y semanas, y las lleva a Hevy semana a semana. */
export async function programRoutes(app: FastifyInstance) {
  requireSession(app);

  const findProgram = (userId: string, id: string, db: Prisma.TransactionClient = prisma) => db.program.findFirst({ where: { id, userId }, include: withBlocks });

  app.get<{ Querystring: { page: number; pageSize: number } }>(
    '/programs',
    { schema: { querystring: { type: 'object', properties: { page: { ...int(1, 1e6), default: 1 }, pageSize: { ...int(1, 50), default: 20 } } } } },
    async (req) => {
      const { page, pageSize } = req.query;
      const where = { userId: req.userId };
      const [total, rows] = await Promise.all([
        prisma.program.count({ where }),
        prisma.program.findMany({ where, include: withBlocks, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * pageSize, take: pageSize }),
      ]);
      const sent = await prisma.publication.findMany({
        where: { userId: req.userId, status: { in: [...PUBLISHED] } },
        select: { session: { select: { template: { select: { programId: true } } } } },
      });
      const inHevy = new Set(sent.map((p) => p.session.template?.programId));
      return { page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)), total, programs: rows.map((p) => ({ ...summary(p), inHevy: inHevy.has(p.id) })) };
    },
  );

  /**
   * De dónde parte un programa nuevo. Si la rutina tiene en Hevy una semana de otro programa, no es la del usuario: se usa
   * la original de ese programa con el peso al que llegó. Si cambió los ejercicios, la rearmó y vale la de ahora.
   */
  async function startingRoutine(userId: string, hevyRoutineId: string, now: HevyRoutineRaw): Promise<RoutineContent> {
    const last = await prisma.publication.findFirst({
      where: { userId, hevyRoutineId, status: { in: [...PUBLISHED] } },
      orderBy: { publishedAt: 'desc' },
      select: { session: { select: { template: { select: { id: true, content: true, program: { include: withBlocks } } } } } },
    });
    const from = last?.session.template;
    if (!from?.program) return now;
    const { original, ...base } = from.content as unknown as RoutineContent;
    const ids = (r: HevyRoutineRaw) => (r.exercises ?? []).map((e) => e.exercise_template_id).join();
    if (ids(base) !== ids(now)) return now;
    const [sent, types] = await Promise.all([
      prisma.publication.findMany({ where: { session: { templateId: from.id } }, select: { payloadSnapshot: true, session: { select: { microcycle: { select: { weekIndex: true } } } } } }),
      prisma.exerciseTemplate.findMany({ where: { userId, hevyId: { in: ids(base).split(',') } }, select: { hevyId: true, type: true } }),
    ]);
    const rules = weekRules(blocksOf(from.program));
    const exercises = withReachedLoads(
      base,
      sent.map((p) => ({ rule: rules[p.session.microcycle.weekIndex - 1], exercises: p.payloadSnapshot as unknown as HevyExerciseBody[] })),
      (id) => types.find((t) => t.hevyId === id)?.type ?? null,
    );
    return { ...now, exercises, original: original ?? base };
  }

  /** Las semanas de cada rutina, o el motivo por el que no se pueden planificar. */
  async function planOf(userId: string, body: CreateBody) {
    if (new Set(body.routines.map((r) => r.routineId)).size < body.routines.length) return { code: 400, error: 'duplicated_routine' } as const;
    if (body.mesocycles.some(({ weeks, progression: { cycle: c } }) => c && c.normal.weeks + c.load.weeks + c.deload.weeks !== weeks)) return { code: 400, error: 'weeks_mismatch' } as const;
    if (body.edits?.some((e) => e.kind && badReps(e.kind.sets))) return { code: 400, error: 'invalid_reps' } as const;
    // Una app anterior no manda las reps de cada tipo de semana: en las de carga eran las que sumaba el modo por reps.
    for (const { progression: p } of body.mesocycles) if (p.cycle) p.cycle.load.reps ??= p.mode === 'reps' ? p.stepReps : 0;
    const routines = await prisma.hevyRoutine.findMany({ where: { userId, deletedAt: null, id: { in: body.routines.map((r) => r.routineId) } } });
    if (routines.length < body.routines.length) return { code: 409, error: 'routine_missing' } as const;
    const raw = new Map<string, RoutineContent>();
    for (const r of routines) raw.set(r.id, await startingRoutine(userId, r.hevyId, r.raw as unknown as HevyRoutineRaw));
    const catalog = new Map(
      (
        await prisma.exerciseTemplate.findMany({
          where: { userId, hevyId: { in: [...raw.values()].flatMap((r) => (r.exercises ?? []).flatMap((e) => e.exercise_template_id ?? [])) } },
          select: { id: true, hevyId: true, title: true, type: true, oneRepMaxKg: true },
        })
      ).map((t) => [t.hevyId, t]),
    );
    if ([...raw.values()].some((r) => !r.exercises?.length || r.exercises.some((e) => !catalog.has(e.exercise_template_id ?? '')))) return { code: 409, error: 'routine_not_ready' } as const;
    const { weightUnit } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { weightUnit: true } });
    const rules = weekRules(body.mesocycles.map((m) => ({ ...m, progression: { ...m.progression, unit: weightUnit as WeightUnit } })));
    const byType = rules.every((w) => hasWeekTypes(w.rules));
    const plans = body.routines.map((r) =>
      raw.get(r.routineId)!.exercises!.map((e, position) => {
        const template = catalog.get(e.exercise_template_id!)!;
        const base = setsFromHevy(e);
        const accessory = r.accessories?.includes(position) ?? accessoryByDefault(base);
        const oneRepMax = oneRepMaxOf(template, [...raw.values()]).kg;
        const planned = planExercise(base, rules, template.type, oneRepMax, accessory);
        const edits = body.edits?.filter((x) => x.routineId === r.routineId && x.position === position) ?? [];
        const own = byType ? rulesByTag(rules, accessory) : rules;
        return { template, base, supersetId: e.superset_id ?? null, restSeconds: e.rest_seconds ?? null, accessory, oneRepMax, rules: own, planned, edited: edits.length > 0, weeks: applyPlanEdits(planned, own, edits, { type: template.type, oneRepMax }) };
      }),
    );
    return { routines, raw, rules, plans };
  }

  // El plan completo antes de crear nada: el usuario lo recorre y lo ajusta semana a semana.
  app.post<{ Body: CreateBody }>('/programs/preview', { schema: { body: createBody } }, async (req, reply) => {
    const plan = await planOf(req.userId, req.body);
    if ('error' in plan) return reply.code(plan.code!).send({ error: plan.error });
    const setsIn = (i: number) => plan.plans.reduce((n, exercises, r) => n + req.body.routines[r].days.length * exercises.reduce((m, e) => m + e.weeks[i].filter(isWork).length, 0), 0);
    return {
      weeks: plan.rules.map((w, i) => ({ week: w.week, mesocycle: w.block, deload: w.deload, kind: w.kind, plannedSets: setsIn(i) })),
      exercises: plan.plans.flatMap((exercises, r) =>
        exercises.map((e, position) => ({
          routineId: req.body.routines[r].routineId,
          position,
          title: e.template.title,
          type: e.template.type,
          accessory: e.accessory,
          routine: summarize(e.base),
          weeks: e.weeks.map(summarize),
          // Lo que propuso DUTY, para marcar lo editado y poder volver.
          planned: e.edited ? e.planned.map(summarize) : null,
          // Set por set, con lo que sube cada semana, para editar por tipo de semana.
          oneRepMaxKg: e.oneRepMax,
          targets: e.weeks.map((s) => s.map(setTarget)),
          plannedTargets: e.edited ? e.planned.map((s) => s.map(setTarget)) : null,
          climbs: e.rules.map((w, i) => climbUnit(w, e.weeks[i], e.oneRepMax)),
        })),
      ),
    };
  });

  app.post<{ Body: CreateBody }>('/programs', { schema: { body: createBody } }, async (req, reply) => {
    const { userId, body } = req;
    // La copia para restaurar y la base del plan salen de la rutina de ahora, no de la última sync.
    await refreshRoutines(userId, body.routines.map((r) => r.routineId));
    const plan = await planOf(userId, body);
    if ('error' in plan) return reply.code(plan.code!).send({ error: plan.error });
    const { routines, raw, rules, plans } = plan;
    const programId = randomUUID();
    const macrocycleId = randomUUID();
    const blocks = body.mesocycles.map((m, ordinal) => ({ id: randomUUID(), userId, macrocycleId, ordinal: ordinal + 1, phase: m.name.trim(), objective: '', weeks: m.weeks, progression: m.progression as object }));
    const weeks = rules.map((w) => ({ id: randomUUID(), userId, mesocycleId: blocks[w.block].id, weekIndex: w.week }));
    const templates = body.routines.map((r, i) => {
      const routine = routines.find((h) => h.id === r.routineId)!;
      return { id: randomUUID(), userId, programId, hevyRoutineId: routine.hevyId, name: routine.title, content: { ...raw.get(r.routineId), accessories: plans[i].flatMap((e, position) => (e.accessory ? [position] : [])) } as object };
    });
    const sessions: { id: string; userId: string; microcycleId: string; templateId: string; day: number; title: string }[] = [];
    const exercises: { id: string; userId: string; sessionId: string; exerciseTemplateId: string; position: number; supersetId: number | null; restSeconds: number | null }[] = [];
    const sets: ReturnType<ReturnType<typeof setRow>>[] = [];
    body.routines.forEach((r, i) => {
      weeks.forEach((week, w) => {
        for (const d of r.days) {
          const sessionId = randomUUID();
          sessions.push({ id: sessionId, userId, microcycleId: week.id, templateId: templates[i].id, day: d, title: templates[i].name });
          plans[i].forEach((e, position) => {
            const exerciseId = randomUUID();
            exercises.push({ id: exerciseId, userId, sessionId, exerciseTemplateId: e.template.id, position, supersetId: e.supersetId, restSeconds: e.restSeconds });
            sets.push(...e.weeks[w].map(setRow(userId, exerciseId)));
          });
        }
      });
    });

    await prisma.$transaction([
      // El programa nuevo puede usar rutinas que antes no contaban: se vuelve a leer desde su inicio.
      forgetWorkoutCursor(userId),
      prisma.program.create({ data: { id: programId, userId, name: body.name.trim(), objective: body.objective?.trim() || null } }),
      prisma.macrocycle.create({ data: { id: macrocycleId, userId, programId, objective: body.objective?.trim() ?? '', startDate: new Date(body.startDate), weeks: rules.length } }),
      prisma.mesocycle.createMany({ data: blocks }),
      prisma.microcycle.createMany({ data: weeks }),
      prisma.routineTemplate.createMany({ data: templates }),
      prisma.plannedSession.createMany({ data: sessions }),
      prisma.plannedExercise.createMany({ data: exercises }),
      prisma.plannedSet.createMany({ data: sets }),
    ]);
    return reply.code(201).send({ id: programId });
  });

  app.get<{ Params: { id: string } }>('/programs/:id', { schema: { params: idParams } }, async (req, reply) => {
    const program = await findProgram(req.userId, req.params.id);
    if (!program) return reply.code(404).send({ error: 'not_found' });
    const [sessions, templates, publications] = await Promise.all([
      prisma.plannedSession.findMany({
        where: { template: { programId: program.id } },
        orderBy: [{ day: 'asc' }, { title: 'asc' }],
        select: { id: true, templateId: true, day: true, title: true, microcycle: { select: { weekIndex: true } }, exercises: { select: { exerciseTemplate: { select: { hevyId: true, type: true, primaryMuscleGroup: true, oneRepMaxKg: true } }, sets: { select: { setType: true, rir: true, loadValue: true, repsMin: true, repsMax: true } } } } },
      }),
      prisma.routineTemplate.findMany({
        where: { programId: program.id },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, content: true },
      }),
      prisma.publication.findMany({
        where: { session: { template: { programId: program.id } }, status: { in: [...PUBLISHED] } },
        select: { status: true, publishedAt: true, session: { select: { templateId: true, microcycle: { select: { weekIndex: true } } } } },
      }),
    ]);
    const routines = templates.map((t) => t.content as unknown as HevyRoutineRaw);
    const byId = new Map(sessions.flatMap((s) => s.exercises.map(({ exerciseTemplate: t }) => [t.hevyId, t] as const)));
    const maxes = new Map([...byId].map(([id, t]) => [id, oneRepMaxOf(t, routines).kg]));
    return {
      ...summary(program),
      weeks: weekRules(blocksOf(program)).map((w) => {
        const own = sessions.filter((s) => s.microcycle.weekIndex === w.week);
        const exercises = own.flatMap((s) => s.exercises.map((e) => ({ type: e.exerciseTemplate.type, muscle: e.exerciseTemplate.primaryMuscleGroup, sets: e.sets })));
        const muscles = setsByMuscle(exercises);
        const rirs = exercises.flatMap((e) => e.sets.flatMap((s) => s.rir ?? []));
        return {
          week: w.week,
          mesocycle: w.block,
          deload: w.deload,
          kind: w.kind,
          rirAvg: rirs.length ? Math.round((rirs.reduce((a, b) => a + b, 0) / rirs.length) * 10) / 10 : null,
          plannedSets: muscles.reduce((n, m) => n + m.sets, 0),
          muscles,
          tonnageKg: tonnage(exercises),
          pctAvg: averagePct(own.flatMap((s) => s.exercises.map((e) => ({ oneRepMax: maxes.get(e.exerciseTemplate.hevyId)!, sets: e.sets })))),
          rir: rirs.length ? { min: Math.min(...rirs), max: Math.max(...rirs) } : null,
          sessions: own.map((s) => ({ id: s.id, routineId: s.templateId, day: s.day, title: s.title, exerciseCount: s.exercises.length })),
        };
      }),
      routines: templates.map((t) => {
        const sent = publications.find((p) => p.session.templateId === t.id);
        return {
          id: t.id,
          title: t.name,
          // Semana que tiene ahora la rutina en Hevy; `outdated`: el plan de esa semana cambió después de enviarla.
          published: sent ? { week: sent.session.microcycle.weekIndex, at: sent.publishedAt, outdated: sent.status === 'OUTDATED' } : null,
        };
      }),
    };
  });

  app.delete<{ Params: { id: string } }>('/programs/:id', { schema: { params: idParams } }, async (req, reply) => {
    const { count } = await prisma.program.deleteMany({ where: { id: req.params.id, userId: req.userId } });
    if (!count) return reply.code(404).send({ error: 'not_found' });
    await dropOrphanWorkouts(req.userId);
    return { deleted: true };
  });

  // Lo entrenado en el programa. Sale de lo guardado en la última sincronización.
  app.get<{ Params: { id: string }; Querystring: { utcOffset: number } }>(
    '/programs/:id/analysis',
    { schema: { params: idParams, querystring: { type: 'object', properties: { utcOffset: { ...int(-900, 900), default: 0 } } } } },
    async (req, reply) => {
      const { userId } = req;
      const program = await findProgram(userId, req.params.id);
      if (!program) return reply.code(404).send({ error: 'not_found' });
      const [templates, workouts, sessions, synced] = await Promise.all([
        prisma.routineTemplate.findMany({ where: { programId: program.id }, select: { hevyRoutineId: true, content: true } }),
        prisma.performedWorkout.findMany({ where: { userId }, orderBy: { startedAt: 'asc' }, select: { raw: true } }),
        prisma.plannedSession.findMany({
          where: { template: { programId: program.id } },
          orderBy: [{ day: 'asc' }, { title: 'asc' }],
          select: {
            microcycle: { select: { weekIndex: true } },
            exercises: { orderBy: { position: 'asc' }, select: { exerciseTemplate: { select: { hevyId: true, title: true, type: true, oneRepMaxKg: true } }, sets: { orderBy: { position: 'asc' } } } },
          },
        }),
        workoutsSyncedAt(userId),
      ]);
      const contents = templates.map((t) => t.content as unknown as HevyRoutineRaw & { accessories?: number[] });
      const mains = contents.flatMap((c) => (c.exercises ?? []).filter((_, i) => !c.accessories?.includes(i)).map((e) => e.exercise_template_id!));
      const types = await prisma.exerciseTemplate.findMany({ where: { userId }, select: { hevyId: true, type: true } });
      const byId = new Map(sessions.flatMap((s) => s.exercises.map(({ exerciseTemplate: t }) => [t.hevyId, t] as const)));
      const maxes = new Map([...byId].map(([id, t]) => [id, oneRepMaxOf(t, contents).kg]));
      const rules = weekRules(blocksOf(program));
      const weekAt = (date: Date) => Math.floor((date.getTime() - req.query.utcOffset * 60_000 - program.macrocycles[0].startDate!.getTime()) / (7 * 86_400_000)) + 1;
      return {
        // Un programa puede empezar con semanas ya pasadas: esas no se entrenaron con él.
        firstWeek: Math.max(1, weekAt(program.createdAt)),
        // Semana de la última lectura de Hevy: de ahí en adelante no se sabe qué se entrenó.
        syncedWeek: synced ? weekAt(synced) : 0,
        plannedWorkouts: rules.map((w) => sessions.filter((s) => s.microcycle.weekIndex === w.week).length),
        ...analyze(workouts.map((w) => w.raw as unknown as HevyWorkoutRaw), {
          startDate: day(program.macrocycles[0].startDate)!,
          weeks: rules.map((w) => w.deload),
          utcOffset: req.query.utcOffset,
          routineIds: new Set(templates.flatMap((t) => t.hevyRoutineId ?? [])),
          mains: new Set(mains),
          types: new Map(types.map((t) => [t.hevyId, t.type])),
          planned: sessions.flatMap((s) => s.exercises.map(({ exerciseTemplate: t, sets }) => ({ week: s.microcycle.weekIndex, exerciseId: t.hevyId, title: t.title, oneRepMax: maxes.get(t.hevyId)!, sets }))),
        }),
      };
    },
  );

  // Una semana de un vistazo: cada ejercicio con lo que tenía antes (la semana anterior o, en la primera, la rutina original).
  app.get<{ Params: { id: string; week: number } }>('/programs/:id/weeks/:week', { schema: { params: weekParams } }, async (req, reply) => {
    const { id, week } = req.params;
    const program = await findProgram(req.userId, id);
    const rule = program && weekRules(blocksOf(program)).find((w) => w.week === week);
    if (!rule) return reply.code(404).send({ error: 'not_found' });
    const sessions = await prisma.plannedSession.findMany({
      where: { template: { programId: id }, microcycle: { weekIndex: { in: [week - 1, week] } } },
      orderBy: [{ day: 'asc' }, { title: 'asc' }],
      include: { microcycle: { select: { weekIndex: true } }, template: { select: { content: true } }, exercises: { orderBy: { position: 'asc' }, include: { exerciseTemplate: { select: { title: true } }, sets: { orderBy: { position: 'asc' } } } } },
    });
    // Los días de una misma rutina son iguales: se muestra una vez.
    const now = sessions.filter((s) => s.microcycle.weekIndex === week);
    const routines = [...new Map(now.map((s) => [s.templateId, s])).values()];
    return {
      week,
      stepKg: plateKg(rule.rules),
      exercises: routines.flatMap((s) => {
        const last = sessions.find((p) => p.templateId === s.templateId && p.microcycle.weekIndex === week - 1);
        const original = (s.template!.content as unknown as HevyRoutineRaw).exercises ?? [];
        return s.exercises.map((e, i) => ({
          routineId: s.templateId,
          position: e.position,
          title: e.exerciseTemplate.title,
          routine: s.title,
          days: now.filter((d) => d.templateId === s.templateId).map((d) => d.day),
          ...summarize(e.sets),
          previous: summarize(last ? last.exercises[i].sets : setsFromHevy(original[e.position])),
        }));
      }),
    };
  });

  // Una sesión con la misma forma que una rutina de Hevy: la app la muestra con el mismo componente.
  app.get<{ Params: { id: string; sessionId: string } }>('/programs/:id/sessions/:sessionId', { schema: { params: idParams } }, async (req, reply) => {
    const session = await prisma.plannedSession.findFirst({
      where: { id: req.params.sessionId, userId: req.userId, template: { programId: req.params.id } },
      include: { microcycle: { select: { weekIndex: true } }, template: { select: { content: true } }, exercises: { orderBy: { position: 'asc' }, include: { exerciseTemplate: true, sets: { orderBy: { position: 'asc' } } } } },
    });
    if (!session) return reply.code(404).send({ error: 'not_found' });
    const original = (session.template!.content as unknown as HevyRoutineRaw).exercises ?? [];
    return {
      id: session.id,
      routineId: session.templateId,
      title: session.title,
      week: session.microcycle.weekIndex,
      day: session.day,
      exercises: session.exercises.map((e) => ({
        index: e.position,
        title: e.exerciseTemplate.title,
        thumbnailUrl: (e.exerciseTemplate.raw as { thumbnail_url?: string | null }).thumbnail_url ?? null,
        restSeconds: e.restSeconds,
        supersetId: e.supersetId,
        notes: (original[e.position]?.pinned_notes ?? []).map((n) => n.content),
        sets: e.sets.map((s) => ({
          index: s.position,
          type: s.setType,
          reps: s.repsMin === s.repsMax ? s.repsMin : null,
          repRange: s.repsMin === s.repsMax ? null : { start: s.repsMin, end: s.repsMax },
          weightKg: s.loadValue,
          durationSeconds: s.durationSeconds,
          distanceMeters: s.distanceMeters,
          rpe: s.rpe,
          rir: s.rir,
        })),
      })),
    };
  });

  // Un ejercicio a lo largo de todo el programa: qué cambia cada semana.
  type ExerciseParams = { id: string; routineId: string; position: number };
  const EXERCISE = '/programs/:id/routines/:routineId/exercises/:position';

  // Una rutina con varios días tiene una fila igual por día: se lee una y se escriben todas.
  const groupByWeek = <T extends { session: { microcycle: { weekIndex: number } } }>(rows: T[], rules: WeekRule[]) => rules.map((w) => rows.filter((r) => r.session.microcycle.weekIndex === w.week));

  async function loadExercise(userId: string, p: ExerciseParams, db: Prisma.TransactionClient = prisma) {
    const program = await findProgram(userId, p.id, db);
    if (!program) return null;
    const rows = await db.plannedExercise.findMany({
      where: { position: p.position, session: { templateId: p.routineId, template: { programId: p.id } } },
      include: { exerciseTemplate: { select: { id: true, hevyId: true, title: true, type: true, oneRepMaxKg: true } }, sets: { orderBy: { position: 'asc' } }, session: { select: { title: true, microcycle: { select: { weekIndex: true } } } } },
    });
    if (!rows.length) return null;
    const routines = await db.routineTemplate.findMany({ where: { programId: p.id }, select: { id: true, content: true } });
    const template = rows[0].exerciseTemplate;
    const weeks = weekRules(blocksOf(program));
    // Las reglas de este ejercicio en una rutina: un accesorio puede progresar distinto que los principales.
    const baseIn = (routineId: string, position: number) => {
      const content = routines.find((r) => r.id === routineId)!.content as unknown as HevyRoutineRaw & { accessories?: number[] };
      return { base: setsFromHevy(content.exercises![position]), accessory: content.accessories?.includes(position) ?? false };
    };
    const byType = weeks.every((w) => hasWeekTypes(w.rules));
    const rulesIn = (routineId: string, position: number) => {
      const { base, accessory } = baseIn(routineId, position);
      return byType ? rulesByTag(weeks, accessory) : rulesFor(weeks, base, template.type);
    };
    // El plan del ejercicio con otro salto o con otro 1RM; `null` si el programa es anterior a los tipos de semana.
    const planWith = (routineId: string, position: number, change: { stepKg?: number; oneRepMaxKg?: number }) => {
      if (!byType) return null;
      const { base, accessory } = baseIn(routineId, position);
      const own = weeks.map((w) => ({ ...w, rules: { ...w.rules, stepKg: change.stepKg ?? w.rules.stepKg } }));
      return planExercise(base, own, template.type, change.oneRepMaxKg ?? oneRepMax.kg, accessory);
    };
    const oneRepMax = oneRepMaxOf(template, routines.map((r) => r.content as unknown as HevyRoutineRaw));
    const rules = rulesIn(p.routineId, p.position);
    return { program: summary(program), rules, rulesIn, planWith, byWeek: groupByWeek(rows, rules), template, oneRepMax, routine: rows[0].session.title };
  }

  app.get<{ Params: ExerciseParams }>(EXERCISE, { schema: { params: idParams } }, async (req, reply) => {
    const found = await loadExercise(req.userId, req.params);
    if (!found) return reply.code(404).send({ error: 'not_found' });
    return exerciseView(found, found.byWeek.map((rows) => rows[0].sets));
  });

  function exerciseView(found: NonNullable<Awaited<ReturnType<typeof loadExercise>>>, plan: PlanSet[][]) {
    const up = raises(plan, found.rules);
    return {
      title: found.template.title,
      routine: found.routine,
      type: found.template.type,
      oneRepMax: found.oneRepMax.kg == null ? null : found.oneRepMax,
      startDate: found.program.startDate,
      weeks: found.rules.map((w, i) => ({ week: w.week, mesocycle: found.program.mesocycles[w.block].name, block: w.block, kind: w.kind, deload: w.deload, mode: w.rules.mode, raise: up[i], ...summarize(plan[i]), targets: plan[i].map(setTarget), climb: climbUnit(w, plan[i], found.oneRepMax.kg) })),
    };
  }

  app.put<{ Params: ExerciseParams; Body: { weeks?: WeekEdit[]; fromWeek?: number; stepKg?: number; oneRepMaxKg?: number; shift?: WeekShift; kinds?: KindEdit[]; dryRun?: boolean } }>(EXERCISE, { schema: { params: idParams, body: editBody } }, async (req, reply) => {
    const { weeks: edits, fromWeek, stepKg, oneRepMaxKg, shift, kinds, dryRun } = req.body;
    if ((edits && badReps(edits)) || kinds?.some((e) => badReps(e.kind.sets))) return reply.code(400).send({ error: 'invalid_reps' });
    return prisma.$transaction(
      async (tx) => {
        // De a una edición por programa: se leen los sets, se calculan y se reemplazan.
        await tx.$queryRaw`SELECT id FROM program WHERE id = ${req.params.id}::uuid AND "userId" = ${req.userId}::uuid FOR UPDATE`;
        const found = await loadExercise(req.userId, req.params, tx);
        if (!found) return reply.code(404).send({ error: 'not_found' });
        const { rules, template } = found;
        if (oneRepMaxKg != null && !usesOneRepMax(template.type)) return reply.code(400).send({ error: 'no_one_rep_max' });

        const withKinds = (before: PlanSet[][]) => kinds!.reduce((plan, e) => applyKind(plan, rules, e, { type: template.type, oneRepMax: found.oneRepMax.kg }), before);
        if (kinds && dryRun) return exerciseView(found, withKinds(found.byWeek.map((rows) => rows[0].sets)));

        // El 1RM es del ejercicio: vale para todas las rutinas del programa que lo tienen.
        let groups: { rules: WeekRule[]; target: PlanSet[][] | null; byWeek: { id: string; sessionId: string; sets: PlanSet[] }[][] }[] = [{ rules, target: stepKg == null ? null : found.planWith(req.params.routineId, req.params.position, { stepKg }), byWeek: found.byWeek }];
        if (oneRepMaxKg != null) {
          const rows = await tx.plannedExercise.findMany({
            where: { exerciseTemplateId: template.id, session: { template: { programId: req.params.id } } },
            include: { sets: { orderBy: { position: 'asc' } }, session: { select: { templateId: true, microcycle: { select: { weekIndex: true } } } } },
          });
          const place = (r: (typeof rows)[number]) => `${r.session.templateId}/${r.position}`;
          groups = [...new Set(rows.map(place))].map((key) => {
            const own = rows.filter((r) => place(r) === key);
            const at = [own[0].session.templateId!, own[0].position] as const;
            return { rules: found.rulesIn(...at), target: found.planWith(...at, { oneRepMaxKg }), byWeek: groupByWeek<(typeof rows)[number]>(own, rules) };
          });
        }
        const changed = groups.flatMap(({ rules: own, target, byWeek }) => {
          const before = byWeek.map((rows) => rows[0].sets);
          const after = kinds
            ? withKinds(before)
            : edits
            ? before.map((sets, i) => edits.filter((e) => e.week === i + 1).reduce(applyEdit, sets))
            : shift
              ? shiftWeeks(before, own, shift)
              : target
                ? retarget(before, own, target, fromWeek!, oneRepMaxKg != null ? 'oneRepMax' : 'step')
                : oneRepMaxKg != null
                  ? repercent(before, own, fromWeek!, oneRepMaxKg)
                  : restep(before, own, fromWeek!, stepKg!, template.type);
          // Por contenido: una semana que queda igual no se reescribe ni se marca como desactualizada en Hevy.
          const text = (sets: PlanSet[]) => JSON.stringify(sets.map(setTarget));
          return after.flatMap((sets, i) => (text(sets) === text(before[i]) ? [] : byWeek[i].map((row) => ({ row, sets }))));
        });
        if (oneRepMaxKg != null) await tx.exerciseTemplate.update({ where: { id: template.id }, data: { oneRepMaxKg } });
        await tx.plannedSet.deleteMany({ where: { exerciseId: { in: changed.map((c) => c.row.id) } } });
        await tx.plannedSet.createMany({ data: changed.flatMap(({ row, sets }) => sets.map(setRow(req.userId, row.id))) });
        await tx.publication.updateMany({ where: { sessionId: { in: changed.map((c) => c.row.sessionId) }, status: 'SYNCED' }, data: { status: 'OUTDATED' } });
        return { updated: changed.length };
      },
      { timeout: 15_000 },
    );
  });

  app.post<{ Params: { id: string }; Body: { week: number; overwrite?: string[] } }>(
    '/programs/:id/publish',
    { schema: { params: idParams, body: { type: 'object', required: ['week'], properties: { week: int(0, 128), overwrite: { type: 'array', maxItems: 14, items: uuid } } } } },
    async (req, reply) => {
      if (!(await findProgram(req.userId, req.params.id))) return reply.code(404).send({ error: 'not_found' });
      return { results: await publishWeek(req.userId, req.params.id, req.body.week, req.body.overwrite ?? []) };
    },
  );
}
