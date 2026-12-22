import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyEdit, bodyFromPlan, generate, restep, summarize, weekRules, type PlanSet, type Progression } from './plan';

const rules: Progression = { stepKg: 2.5, rirStart: 3, rirEnd: 1, deload: true, deloadLoadPct: 10, deloadSetsPct: 50 };
const set = (p: Partial<PlanSet> = {}): PlanSet => ({ setType: 'normal', repsMin: 6, repsMax: 8, loadValue: 60, rir: null, durationSeconds: null, distanceMeters: null, customMetric: null, ...p });
const base = [set({ setType: 'warmup', loadValue: 30 }), set(), set(), set({ loadValue: 50 }), set({ loadValue: 50 })];
const weeks = weekRules([
  { weeks: 4, progression: rules },
  { weeks: 2, progression: { ...rules, stepKg: 5, deload: false } },
]);
const tops = (plan: PlanSet[][]) => plan.map((s) => summarize(s).kg);

test('sube el peso cada semana, baja el RIR, descarga y el bloque siguiente continúa', () => {
  const plan = generate(base, weeks, 'weight_reps');
  assert.deepEqual(tops(plan), [60, 62.5, 65, 58.5, 70, 75]);
  assert.deepEqual(plan.map((s) => summarize(s).rir), [3, 2, 1, 3, 3, 1]);
  assert.deepEqual(plan.map((s) => summarize(s).sets), [4, 4, 4, 2, 4, 4]);
  assert.ok(plan.every((s) => s[0].loadValue === 30 && s[0].rir === null)); // el calentamiento no progresa
  assert.equal(plan[2][3].loadValue, 55); // los back-off suben lo mismo
});

test('ejercicios asistidos: progresar es quitar ayuda; sin peso, no se inventa', () => {
  assert.deepEqual(tops(generate([set({ loadValue: 20 })], weeks, 'bodyweight_assisted_reps')), [20, 17.5, 15, 16.5, 10, 5]);
  assert.deepEqual(tops(generate([set({ loadValue: null })], weeks, 'reps_only')), Array(6).fill(null));
  const [plank] = generate([set({ repsMin: null, repsMax: null, loadValue: null, durationSeconds: 60 })], weeks, 'duration');
  assert.equal(plank[0].rir, null);
});

test('cambiar el incremento no toca las semanas anteriores', () => {
  const plan = generate(base, weeks, 'weight_reps');
  assert.deepEqual(tops(restep(plan, weeks, 2, 1, 'weight_reps')), [60, 62.5, 63.5, 57, 64.5, 65.5]);
  assert.deepEqual(tops(restep(plan, weeks, 4, 1, 'weight_reps')), [60, 62.5, 65, 58.5, 66, 67]);
});

test('editar una semana conserva calentamiento y back-offs', () => {
  const out = applyEdit(base, { week: 1, kg: 65, sets: 5, repsMin: 5, repsMax: 5, rir: 2 });
  assert.deepEqual(out.map((s) => s.loadValue), [30, 65, 65, 55, 55, 55]);
  assert.deepEqual(summarize(out), { sets: 5, kg: 65, repsMin: 5, repsMax: 5, rir: 2 });
  assert.equal(out[0].repsMin, 6);
  assert.deepEqual(applyEdit(base, { week: 1, sets: 1 }).map((s) => s.loadValue), [30, 60]);
  assert.equal(summarize(applyEdit([set({ loadValue: null })], { week: 1, kg: 10 })).kg, 10);
});

test('a Hevy viajan reps fijas o rango, y el RIR como nota sin perder las del usuario', () => {
  const remote = { exercises: [{ index: 0, title: 'X', exercise_template_id: 'x', pinned_notes: [{ content: 'Codos adentro' }, { content: 'Duty · Week 1 · RIR 3' }] }] };
  const [e] = bodyFromPlan(2, [{ hevyTemplateId: 'x', supersetId: null, restSeconds: 90, sets: [set({ rir: 2 }), set({ repsMin: 5, repsMax: 5 })] }], remote);
  assert.deepEqual(e.pinned_notes, [{ content: 'Codos adentro' }, { content: 'Duty · Week 2 · RIR 2' }]);
  assert.deepEqual([e.sets[0].reps, e.sets[0].rep_range], [null, { start: 6, end: 8 }]);
  assert.deepEqual([e.sets[1].reps, e.sets[1].rep_range], [5, null]);
});
