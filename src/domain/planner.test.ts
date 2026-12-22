import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CycleProgression } from '@/api/programs';

import { arrangeWeek, describeProgression, editedFields, planProgram, resetEdits, resizeProgram, splitEdits, suggestDay, toMesocycles, toPlanEdits, trainedOnce, type DraftEdit, type ProgramDraft } from './planner.ts';

const routine = (id: string, ...muscles: string[]) => ({ id, title: id, muscles: muscles.map((muscle) => ({ muscle, sets: 4 })) });
const push = routine('push', 'chest', 'shoulders', 'triceps');
const pull = routine('pull', 'lats', 'biceps');
const legs = routine('legs', 'quadriceps', 'hamstrings');

const modes = (d: ProgramDraft) => toMesocycles(d).map((m) => `${m.progression.mode} ${m.weeks}`);
const longer = (s: CycleProgression, weeks: number): CycleProgression => ({ ...s, cycle: { ...s.cycle, load: { ...s.cycle.load, weeks } } });

test('la propuesta: fuerza alterna sets y peso y termina en un pico; las otras repiten', () => {
  assert.deepEqual(modes(planProgram('strength')), ['reps 5', 'percent 5', 'percent 4']);
  assert.deepEqual(modes(planProgram('strength', 5)), ['reps 5', 'percent 5', 'reps 5', 'percent 5', 'percent 4']);
  assert.deepEqual(modes(planProgram('strength', 1)), ['percent 5']);
  assert.deepEqual(modes(planProgram('muscle')), ['reps 5', 'reps 5', 'reps 5']);
  assert.equal(describeProgression(planProgram('strength').general, 5), '80% of 1RM in load weeks');
  assert.equal(describeProgression(planProgram('maintenance').general, 5), 'same weight and reps');
});

test('cambiar la cantidad de mesociclos rearma la propuesta, salvo que alguno se haya tocado', () => {
  const strength = planProgram('strength');
  assert.deepEqual(modes(resizeProgram('strength', strength, 2)), ['percent 5', 'percent 4']);
  const touched = { ...strength, own: [longer(strength.general, 1), ...strength.own.slice(1)] };
  assert.deepEqual(modes(resizeProgram('strength', touched, 4)), ['percent 3', 'percent 5', 'percent 4', 'percent 5']);
});

test('los cambios a mano siguen a su semana y avisan si desaparece', () => {
  const draft = planProgram('muscle', 2);
  const edit = (block: number, kind: 'normal' | 'load', nth: number, onward = false): DraftEdit => ({ routineId: 'push', position: 0, place: { block, kind, nth }, onward, kg: 90 });
  const edits = [edit(0, 'load', 2), edit(1, 'normal', 0)];
  assert.deepEqual(toPlanEdits(draft, edits).map((e) => e.week), [4, 6]);
  const more = { ...draft, general: longer(draft.general, 4) };
  assert.deepEqual(toPlanEdits(more, edits).map((e) => e.week), [4, 7]);
  assert.deepEqual(splitEdits(draft, more, edits).lostWeeks, []);
  assert.deepEqual(splitEdits(draft, { ...draft, general: longer(draft.general, 2) }, edits), { kept: [edits[1]], lostWeeks: [4] });
});

test('volver a la propuesta anula también lo que venía de una semana anterior', () => {
  const draft = planProgram('muscle', 2);
  const at = (nth: number, onward: boolean): DraftEdit => ({ routineId: 'push', position: 0, place: { block: 0, kind: 'load', nth }, onward, kg: 90 });
  const target = (nth: number, onward = false) => ({ routineId: 'push', position: 0, place: { block: 0, kind: 'load' as const, nth }, onward });
  assert.deepEqual(resetEdits(draft, [at(1, false)], target(1)), []);
  assert.deepEqual(resetEdits(draft, [at(0, true), at(1, false)], target(1)), [at(0, true), { ...target(1), reset: true }]);
  assert.deepEqual(resetEdits(draft, [at(0, true), at(1, false)], target(0, true)), []);
  assert.equal(resetEdits(draft, [{ ...at(1, false), routineId: 'pull' }], target(1)).length, 1);
});

test('qué se marca como editado', () => {
  const week = { sets: 3, kg: 80, rir: 1, setReps: [{ min: 6, max: 8 }] };
  assert.deepEqual(editedFields(week, undefined), []);
  assert.deepEqual(editedFields({ ...week, kg: 90, setReps: [{ min: 5, max: 7 }] }, week), ['kg', 'reps']);
  assert.deepEqual(editedFields({ ...week, sets: 4, setReps: [...week.setReps, { min: 6, max: 8 }] }, week), ['sets']);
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
