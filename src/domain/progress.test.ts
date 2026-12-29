import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Analysis, ExerciseProgress } from '@/api/programs';

import { barAxis, chartWeeks, hasMains, lineAxis, mesocycleRecap } from './progress.ts';
import type { WeekPlan } from './types.ts';

type Cell = ExerciseProgress['weeks'][number];
const planned = (sets: number, rir: number, pct: number | null) => ({ sets, kg: 80, repsMin: 6, repsMax: 8, rir, pct, tonnageKg: sets * 100 });
const done = (sets: number, maxKg: number | null) => ({ sets, kg: 80, reps: 6, maxKg, tonnageKg: sets * 90 });
const cell = (p: Cell['planned'], d: Cell['done'] = null, record: Cell['record'] = null): Cell => ({ planned: p, done: d, record });

// Mesociclo de 4 semanas con la descarga en la 3; hoy es la 4.
const weeks = [1, 2, 3, 4, 5].map((index) => ({ index, mesocycle: index === 5 ? 1 : 0, deload: index === 3, kind: null, status: index < 4 ? 'completed' : index === 4 ? 'in-progress' : 'planned' })) as unknown as WeekPlan[];
const analysis = (over: Partial<Analysis> = {}): Analysis => ({
  firstWeek: 1,
  syncedWeek: 4,
  plannedWorkouts: [2, 2, 2, 2, 2],
  weekWorkouts: [2, 1, 2, 1, 0],
  weekExtraSets: [0, 3, 0, 0, 0],
  exercises: [
    { exerciseId: 'bench', title: 'Bench', main: true, weeks: [cell(planned(4, 3, 80), done(4, 100)), cell(planned(6, 1, 84), done(3, 105), { kg: 82, reps: 6 }), cell(planned(2, 4, 70), done(2, 90)), cell(planned(6, 1, 86), done(6, 110), { kg: 85, reps: 6 }), cell(planned(4, 3, 80))] },
    { exerciseId: 'curl', title: 'Curl', main: false, weeks: [cell(planned(2, 0, 60), done(2, 30)), cell(planned(2, 1, 60)), cell(planned(1, 4, null), done(1, null)), cell(planned(2, 1, 60)), cell(planned(2, 3, 60))] },
  ],
  ...over,
});

test('gráfico: suma los ejercicios elegidos y solo de su mesociclo', () => {
  const all = chartWeeks({ weeks }, analysis(), 'all', 0);
  assert.deepEqual(all.map((w) => [w.plannedSets, w.doneSets, w.plannedKg, w.doneKg]), [[6, 6, 600, 540], [8, 3, 800, 270], [3, 3, 300, 270], [8, 6, 800, 540]]);
  assert.deepEqual([all[0].pct, all[0].rir, all[2].pct], [70, 2, 70]); // el RIR pesa por sets; sin 1RM no cuenta en el %
  assert.deepEqual(chartWeeks({ weeks }, analysis(), 'main', 0).map((w) => w.plannedSets), [4, 6, 2, 6]);
});

test('gráfico: el 1RM es de un solo ejercicio y saltea la descarga', () => {
  assert.deepEqual(chartWeeks({ weeks }, analysis(), { exerciseId: 'bench' }, 0).map((w) => w.max), [100, 105, null, 110]);
  assert.deepEqual(chartWeeks({ weeks }, analysis(), 'main', 0).map((w) => w.max), [null, null, null, null]);
});

test('gráfico: el peso máximo es lo levantado y, en lo que falta entrenar, lo planificado', () => {
  const top = (a: Analysis, scope: Parameters<typeof chartWeeks>[2], block = 0) => chartWeeks({ weeks }, a, scope, block).map((w) => w.top);
  const real = { kg: 80, done: true };
  assert.deepEqual(top(analysis(), { exerciseId: 'bench' }), [real, real, real, real]); // la descarga también
  assert.deepEqual(top(analysis(), { exerciseId: 'bench' }, 1), [{ kg: 80, done: false }]);
  // Una semana terminada sin entrenar queda vacía; la que está en curso todavía muestra el plan.
  assert.deepEqual(top(analysis(), { exerciseId: 'curl' }), [real, null, real, { kg: 80, done: false }]);
  assert.deepEqual(top(analysis(), 'main'), [null, null, null, null]);

  const assisted = analysis();
  for (const w of assisted.exercises[0].weeks) if (w.done) Object.assign(w.done, { kg: null, reps: null });
  assert.deepEqual(top(assisted, { exerciseId: 'bench' }), [null, null, null, null]);
});

test('lo que no se sabe no es cero: semanas futuras, sin sincronizar o anteriores al programa', () => {
  const curl = (over: Partial<Analysis>) => chartWeeks({ weeks }, analysis(over), { exerciseId: 'curl' }, 0).map((w) => w.doneSets);
  assert.deepEqual(curl({}), [2, 0, 1, 0]);
  assert.deepEqual(curl({ syncedWeek: 3 }), [2, 0, 1, null]);
  assert.deepEqual(curl({ firstWeek: 3 }), [2, null, 1, 0]);
  assert.deepEqual(chartWeeks({ weeks }, analysis(), 'all', 1)[0].doneSets, null);
});

test('resumen: solo semanas cerradas, con subas y bajas', () => {
  const r = mesocycleRecap({ weeks }, analysis(), 0)!;
  assert.deepEqual([r.through, r.workouts, r.sets, r.kg, r.extraSets], [3, { done: 5, planned: 6 }, { done: 12, planned: 17 }, { done: 1080, planned: 1700 }, 3]);
  assert.deepEqual(r.lifts.map((l) => [l.title, l.from, l.to, l.pct]), [['Bench', 100, 105, 5]]);
  assert.deepEqual([r.recordCount, r.records], [1, [{ title: 'Bench', week: 2, kg: 82, reps: 6 }]]);

  const down = analysis();
  down.exercises[0].weeks[1].done!.maxKg = 97;
  assert.equal(mesocycleRecap({ weeks }, down, 0)!.lifts[0].pct, -3);
});

test('resumen: no juzga semanas sin leer de Hevy ni las previas al programa', () => {
  assert.equal(mesocycleRecap({ weeks }, analysis({ syncedWeek: 2 }), 0)!.through, 1);
  assert.equal(mesocycleRecap({ weeks }, analysis({ syncedWeek: 0 }), 0), null);
  assert.deepEqual(mesocycleRecap({ weeks }, analysis({ firstWeek: 3 }), 0)!.workouts, { done: 2, planned: 2 });
  assert.equal(mesocycleRecap({ weeks }, analysis(), 1), null);
});

test('sin complementarios no hay nada que filtrar', () => {
  const a = analysis();
  assert.equal(hasMains(a), true);
  assert.equal(hasMains({ ...a, exercises: a.exercises.slice(0, 1) }), false);
});

test('ejes: las barras parten de 0; la línea muestra un rango mínimo y siempre entra', () => {
  assert.deepEqual(barAxis([68, 78]).ticks, [0, 20, 40, 60, 80]);
  assert.deepEqual(barAxis([0]).ticks, [0, 1]);
  assert.deepEqual(lineAxis([78, 82], 20).ticks, [70, 80, 90]);
  for (const values of [[95, 97.5, 99.9], [100], [3, 1, 1, 4], [0.5], [59, 61], [412, 455]]) {
    const { min, max, ticks } = lineAxis(values, values[0] * 0.1);
    assert.ok(min <= Math.min(...values) && max >= Math.max(...values), `${values}: ${min} a ${max}`);
    assert.ok(ticks.length >= 3 && ticks.length <= 5, `${values}: ${ticks}`);
  }
});
