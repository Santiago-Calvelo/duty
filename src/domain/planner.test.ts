import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CycleProgression } from '@/api/programs';

import { arrangeWeek, describeProgression, editedFields, maxReps, planProgram, plate, resetEdits, isOnlyThatWeek, resizeProgram, rulesProblem, spreadEdits, splitEdits, suggestDay, toMesocycles, toPlanEdits, trainedOnce, weekPlaces, weekWarning, withMode, type DraftEdit, type ProgramDraft } from './planner.ts';
import { setWeightUnit } from './units.ts';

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

test('en libras: salto propuesto de 5, y sus múltiplos', () => {
  setWeightUnit('lbs');
  const { general, own } = planProgram('strength');
  assert.deepEqual([general.stepKg, own[2]!.stepKg, plate(5), plate(7.5), plate(1)], [5, 5, 5, 2.5, 1]);
  assert.equal(describeProgression(withMode(general, 'weight'), 5), '+5 lbs in load weeks');
  assert.deepEqual(modes(resizeProgram('strength', planProgram('strength'), 2)), ['percent 5', 'percent 4']);
  setWeightUnit('kg');
  assert.equal(planProgram('muscle').general.stepKg, 1);
});

test('cada modo propone reglas que tienen sentido juntas', () => {
  const muscle = planProgram('muscle').general;
  for (const goal of ['strength', 'muscle', 'maintenance'] as const) for (const m of toMesocycles(planProgram(goal, 6))) assert.equal(rulesProblem(m.progression), null);
  const at = (mode: CycleProgression['mode']) => withMode(muscle, mode).cycle;
  assert.deepEqual((['reps', 'weight', 'percent'] as const).map((m) => [at(m).load.reps, at(m).deload.reps, at(m).load.sets]), [[1, -2, 1], [-1, 0, 0], [0, 0, 0]]);
  // Muchas semanas de carga: por % suma menos cada semana, para que la última tenga reps posibles.
  const long = withMode(longer(muscle, 6), 'percent');
  assert.ok(long.cycle.load.pctStep <= 2.5 && rulesProblem(long) === null);
  assert.equal(describeProgression({ ...muscle, cycle: { ...muscle.cycle, load: { ...muscle.cycle.load, reps: -2 } } }, 5), '−2 reps in each load week');
});

test('los límites de las reglas: qué combinaciones no se permiten', () => {
  const muscle = planProgram('muscle').general;
  const why = (mode: CycleProgression['mode'], kind: 'normal' | 'load' | 'deload', change: object) => {
    const p = withMode(muscle, mode);
    return rulesProblem({ ...p, cycle: { ...p.cycle, [kind]: { ...p.cycle[kind], ...change } } });
  };
  assert.equal(why('reps', 'load', { reps: -3 }), null);
  assert.match(why('reps', 'load', { rir: 4 })!, /never easier/);
  assert.match(why('reps', 'deload', { sets: 1 })!, /never harder/);
  assert.match(why('reps', 'deload', { rir: 2 })!, /never harder/);
  assert.match(why('reps', 'deload', { reps: 1 })!, /never adds reps/);
  assert.match(why('weight', 'load', { reps: 1 })!, /never go up/);
  assert.match(why('weight', 'load', { sets: 1 })!, /Extra sets/);
  assert.match(why('percent', 'load', { sets: 1 })!, /Extra sets/);
  assert.match(why('percent', 'load', { pct: 72.5 })!, /lighter to heavier/);
  assert.match(why('percent', 'deload', { pct: 77.5 })!, /lighter to heavier/);
  assert.equal(why('percent', 'load', { pct: 95, pctStep: 0 }), 'At 95% there are no reps left with RIR 1. The highest RIR that fits is 0.');
  assert.deepEqual([maxReps(75, 3), maxReps(80, 1), maxReps(65, 4), maxReps(100, 0)], [7, 6, 12, 1]);
});

test('aviso al escribir una semana: qué no cierra y con qué se arregla', () => {
  const places = weekPlaces(planProgram('muscle', 1)); // normal, carga x3, descarga
  const w = (kg: number | null, min: number, sets = 4, rir = 1) => ({ kg, sets, rir, setReps: [{ min, max: min + 2 }] });
  const weeks = [w(80, 6, 4, 3), w(80, 6), w(82.5, 5), w(85, 5), w(77.5, 6, 2, 4)];
  const warn = (i: number, next: ReturnType<typeof w>, type = 'weight_reps', from = weeks) => weekWarning(from, places, i, next, from[i], type);
  assert.deepEqual(warn(2, w(82.5, 8)), { title: 'More weight and more reps than week 2', detail: 'Week 2 is 4 sets, 80 kg, 6-8 reps, RIR 1.', fix: { label: 'Use 6-8 reps', reps: 6 } });
  assert.equal(warn(2, w(82.5, 6)), null);
  assert.equal(warn(2, w(80, 9)), null);
  assert.equal(warn(2, w(82.5, 5, 5))!.fix.sets, 4);
  assert.equal(warn(2, w(82.5, 5, 4, 5))!.fix.rir, 3);
  assert.deepEqual([warn(4, w(90, 6, 2, 4))!.fix.kg, warn(4, w(77.5, 6, 5, 4))!.fix.sets, warn(4, w(77.5, 6, 2, 1))!.fix.rir], [77.5, 2, 4]);
  assert.equal(warn(0, w(100, 12, 4, 3)), null);
  // En asistidos, menos kilos es más carga.
  const assisted = [w(20, 6, 4, 3), w(20, 6), w(17.5, 5), w(15, 5), w(20, 6, 2, 4)];
  assert.equal(warn(2, w(17.5, 8), 'bodyweight_assisted_reps', assisted)!.title, 'Less help and more reps than week 2');
  assert.equal(warn(2, w(22.5, 8), 'bodyweight_assisted_reps', assisted), null);
  assert.equal(warn(4, w(10, 6, 2, 4), 'bodyweight_assisted_reps', assisted)!.title, 'A deload with less help than week 1');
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
  // Un cambio de tipo de semana vale para todas las de ese tipo: volver en una no lo borra de las otras.
  const kind: DraftEdit = { ...at(0, false), kg: undefined, kind: { sets: [] } };
  assert.deepEqual(resetEdits(draft, [kind], target(0)), [kind, { ...target(0), reset: true }]);
  assert.deepEqual(resetEdits(draft, [kind], target(2)), [kind, { ...target(2), reset: true }]);
  assert.equal(isOnlyThatWeek(kind, target(0)), false);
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

test('spreadEdits: pasa a las siguientes solo lo de esa semana y ese ejercicio', () => {
  const edit = (position: number, nth: number) => ({ routineId: 'push', position, place: { block: 0, kind: 'load' as const, nth }, onward: false, kg: 90 });
  const edits: DraftEdit[] = [edit(0, 0), edit(1, 0), edit(0, 1)];
  assert.deepEqual(spreadEdits(edits, edit(0, 0)).map((e) => e.onward), [true, false, false]);
  assert.equal(isOnlyThatWeek(spreadEdits(edits, edit(0, 0))[0], edit(0, 0)), false);
});
