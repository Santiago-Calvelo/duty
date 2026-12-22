import assert from 'node:assert/strict';
import { test } from 'node:test';

import { arrangeWeek, describeProgression, LENGTHS, planMacrocycle, planMesocycle, planMicrocycle, suggestDay, trainedOnce, type Goal } from './planner.ts';

const shape = (blocks: { name: string; weeks: number }[]) => blocks.map((b) => `${b.name} ${b.weeks}`);
const routine = (id: string, ...muscles: string[]) => ({ id, title: id, muscles: muscles.map((muscle) => ({ muscle, sets: 4 })) });
const push = routine('push', 'chest', 'shoulders', 'triceps');
const pull = routine('pull', 'lats', 'biceps');
const legs = routine('legs', 'quadriceps', 'hamstrings');

test('macrociclo de fuerza: acumulación, fuerza y pico; más largo, repite el par', () => {
  assert.deepEqual(shape(planMacrocycle('strength', 14)), ['Accumulation 5', 'Strength 5', 'Peak 4']);
  assert.deepEqual(shape(planMacrocycle('strength', 10)), ['Accumulation 4', 'Strength 3', 'Peak 3']);
  assert.deepEqual(shape(planMacrocycle('strength', 24)), ['Accumulation 1 5', 'Strength 1 5', 'Accumulation 2 5', 'Strength 2 5', 'Peak 4']);
});

test('cualquier duración suma sus semanas, entra en los límites y termina en descarga', () => {
  for (const goal of ['strength', 'muscle', 'maintenance'] satisfies Goal[]) {
    for (let n = LENGTHS.macro.min; n <= LENGTHS.macro.max; n++) {
      const blocks = planMacrocycle(goal, n);
      assert.equal(blocks.reduce((sum, b) => sum + b.weeks, 0), n);
      assert.ok(blocks.length > 1 && blocks.length <= 13, `${goal} ${n}: ${blocks.length} bloques`);
      assert.ok(blocks.every((b) => b.weeks >= 3 && b.weeks <= 8 && b.progression.deload && b.progression.setsEndPct <= 130));
    }
  }
});

test('mesociclo y microciclo', () => {
  assert.deepEqual(planMesocycle('muscle', 6).map((b) => [b.weeks, b.progression.mode, b.progression.setsEndPct]), [[6, 'reps', 120]]);
  assert.equal(describeProgression(planMesocycle('strength', 6)[0].progression, 6), '75 to 85% of 1RM');
  assert.deepEqual(planMicrocycle('hard').map((b) => [b.weeks, b.progression.rirStart, b.progression.deload]), [[1, 1, false]]);
  assert.equal(describeProgression(planMicrocycle('deload')[0].progression, 1), '10% less weight, 50% fewer sets');
});

test('la semana: dos veces por músculo y sin repetirlo en días seguidos', () => {
  const one = arrangeWeek([push]);
  assert.deepEqual(one, { push: [1, 3, 5] });
  const days = arrangeWeek([push, pull, legs]);
  assert.deepEqual(Object.values(days).flat().sort(), [1, 2, 3, 4, 5]);
  assert.equal(trainedOnce([push, pull, legs], days).length, 2); // cinco días: una rutina queda con uno
  const upper = [routine('upper a', 'chest', 'lats'), routine('upper b', 'chest', 'lats'), routine('lower a', 'quadriceps'), routine('lower b', 'quadriceps')];
  const split = arrangeWeek(upper);
  assert.ok(Math.abs(split['upper a'][0] - split['upper b'][0]) > 1);
  assert.deepEqual(trainedOnce(upper, split), []);
  assert.deepEqual(arrangeWeek([]), {});
  const many = arrangeWeek(Array.from({ length: 9 }, (_, i) => routine(`r${i}`, 'chest')));
  assert.equal(Object.keys(many).length, 9);
});

test('sugerencia: el día libre en que el músculo que falta entrena otra vez', () => {
  const days = { push: [1, 4], pull: [2, 5], legs: [3] };
  assert.deepEqual(trainedOnce([push, pull, legs], days), ['quadriceps', 'hamstrings']);
  const s = suggestDay([push, pull, legs], days)!;
  assert.deepEqual([s.routine.id, s.day], ['legs', 6]);
  assert.equal(suggestDay([push], { push: [1, 2, 3, 4, 5, 6, 7] }), null);
});
