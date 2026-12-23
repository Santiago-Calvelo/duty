import assert from 'node:assert/strict';
import { test } from 'node:test';

import { analyze, type AnalysisContext } from './analysis';

const ctx: AnalysisContext = {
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
