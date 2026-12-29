import assert from 'node:assert/strict';
import { test } from 'node:test';

import { analyze, type AnalysisContext, type PlannedEntry } from './analysis';

const entry = (week: number, exerciseId: string, count: number, kg: number, reps: number, rir = 2): PlannedEntry => ({
  week,
  exerciseId,
  title: exerciseId,
  oneRepMax: 100,
  sets: [{ setType: 'warmup', loadValue: 40, rir: null }, ...Array.from({ length: count }, () => ({ setType: 'normal', loadValue: kg, rir }))].map((s) => ({ repsMin: reps, repsMax: reps, durationSeconds: null, distanceMeters: null, customMetric: null, ...s })),
});
const ctx: AnalysisContext = {
  planned: [],
  startDate: '2026-12-21',
  weeks: [false, false, false, true],
  utcOffset: 180,
  routineIds: new Set(['push']),
  mains: new Set(['bench', 'squat']),
  types: new Map([['bench', 'weight_reps'], ['squat', 'weight_reps'], ['dips', 'bodyweight_assisted_reps']]),
};
const workout = (start_time: string, exercises: [string, [number, number][]][], routine_id: string | null = 'push') => ({
  id: start_time,
  title: 'Push',
  routine_id,
  start_time,
  updated_at: start_time,
  exercises: exercises.map(([id, sets]) => ({ title: id, exercise_template_id: id, sets: [{ type: 'warmup', weight_kg: 200, reps: 5 }, ...sets.map(([weight_kg, reps]) => ({ type: 'normal', weight_kg, reps }))] })),
});

test('cuenta solo rutinas del programa, dentro de sus fechas y en hora local, sin calentamientos', () => {
  const a = analyze(
    [
      workout('2026-12-22T12:00:00Z', [['bench', [[80, 6], [80, 6]]]]),
      // Lunes 01:00 UTC: en Argentina todavía es domingo de la semana 1.
      workout('2026-12-28T01:00:00Z', [['bench', [[80, 6]]]]),
      workout('2026-12-20T12:00:00Z', [['bench', [[99, 6]]]]),
      workout('2026-12-23T12:00:00Z', [['bench', [[99, 6]]]], null),
      workout('2026-12-23T12:00:00Z', [['bench', [[99, 6]]]], 'other'),
    ],
    ctx,
  );
  assert.deepEqual([a.workouts, a.sets, a.kg, a.weekSets], [2, 3, 1440, [3, 0, 0, 0]]);
});

test('récord: más peso, o más reps con el mismo; el primer entreno no cuenta', () => {
  const a = analyze(
    [
      workout('2026-12-22T12:00:00Z', [['bench', [[80, 6]]], ['dips', [[20, 8]]]]),
      workout('2026-12-24T12:00:00Z', [['bench', [[80, 7]]], ['dips', [[30, 8]]]]),
      workout('2026-12-29T12:00:00Z', [['bench', [[82, 5]]]]),
      workout('2026-12-31T12:00:00Z', [['bench', [[82, 5]]]]),
    ],
    ctx,
  );
  assert.deepEqual(a.records.map((r) => [r.exerciseId, r.week, r.kg, r.reps]), [['bench', 1, 80, 7], ['bench', 2, 82, 5]]);
});

test('1RM: el porcentaje solo si subió, sin mirar la descarga', () => {
  const a = analyze(
    [
      workout('2026-12-22T12:00:00Z', [['bench', [[80, 6]]], ['squat', [[120, 6]]]]),
      workout('2026-12-29T12:00:00Z', [['bench', [[90, 6]]], ['squat', [[100, 6]]]]),
      workout('2027-01-12T12:00:00Z', [['bench', [[50, 6]]]]),
    ],
    ctx,
  );
  assert.deepEqual(a.lifts.map((l) => [l.exerciseId, l.kg, l.pct]), [['bench', 108, 13], ['squat', 144, null]]);
});

test('las reps planificadas son las del set más pesado, como las hechas', () => {
  const planned = [{ ...entry(1, 'bench', 1, 80, 10), sets: [...entry(1, 'bench', 1, 80, 10).sets, ...entry(1, 'bench', 1, 100, 5).sets] }];
  const [bench] = analyze([workout('2026-12-22T12:00:00Z', [['bench', [[100, 5], [80, 10]]]])], { ...ctx, planned }).exercises;
  const { planned: plan, done } = bench.weeks[0];
  assert.deepEqual([plan!.sets, plan!.kg, plan!.repsMin, plan!.repsMax, done!.kg, done!.reps], [2, 100, 5, 5, 100, 5]);
});

test('plan y real por ejercicio: suma los días, sin calentamientos ni ejercicios de afuera', () => {
  const a = analyze(
    [
      workout('2026-12-22T12:00:00Z', [['bench', [[80, 6], [80, 5]]], ['curl', [[20, 10]]]]),
      workout('2026-12-24T12:00:00Z', [['bench', [[82, 6]]]]),
      workout('2026-12-29T12:00:00Z', [['bench', [[80, 8]]], ['dips', [[30, 8]]]]),
    ],
    { ...ctx, planned: [entry(1, 'bench', 3, 80, 6), entry(1, 'bench', 2, 70, 8, 3), entry(2, 'bench', 3, 85, 6), entry(2, 'dips', 2, 30, 8)] },
  );
  assert.deepEqual(a.exercises.map((e) => [e.exerciseId, e.main]), [['bench', true], ['dips', false]]);
  const [bench, dips] = a.exercises;
  assert.deepEqual(bench.weeks[0], {
    planned: { sets: 5, kg: 80, repsMin: 6, repsMax: 6, rir: 2.4, pct: 75, tonnageKg: 2560 },
    done: { sets: 3, kg: 82, reps: 6, maxKg: 98.4, tonnageKg: 1372 },
    record: { kg: 82, reps: 6 },
  });
  assert.equal(bench.weeks[1].record, null); // menos peso, aunque su 1RM estimado sea mayor
  assert.deepEqual(bench.weeks[2], { planned: null, done: null, record: null });
  assert.deepEqual(dips.weeks[1].done, { sets: 1, kg: null, reps: null, maxKg: null, tonnageKg: 0 }); // asistido: solo cuentan los sets
  assert.deepEqual([a.weekWorkouts, a.weekExtraSets], [[2, 1, 0, 0], [1, 0, 0, 0]]);
});
