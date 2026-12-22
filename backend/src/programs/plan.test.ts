import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyEdit, applyPlanEdits, bodyFromPlan, estimateOneRepMax, generate, repercent, restep, rulesFor, setsByMuscle, shiftWeeks, summarize, tonnage, weekRules, type PlanSet, type Progression } from './plan';

const rules: Progression = { mode: 'weight', stepKg: 2.5, stepReps: 1, stepWeeks: 3, pctStart: 70, pctEnd: 80, rirStart: 3, rirEnd: 1, mainOnly: false, setsStartPct: 100, setsEndPct: 100, deload: true, deloadLoadPct: 10, deloadSetsPct: 50 };
const set = (p: Partial<PlanSet> = {}): PlanSet => ({ setType: 'normal', repsMin: 6, repsMax: 8, loadValue: 60, rir: null, durationSeconds: null, distanceMeters: null, customMetric: null, ...p });
const base = [set({ setType: 'warmup', loadValue: 30 }), set(), set(), set({ loadValue: 50 }), set({ loadValue: 50 })];
const weeks = weekRules([
  { weeks: 4, progression: rules },
  { weeks: 2, progression: { ...rules, stepKg: 5, deload: false } },
]);
const tops = (plan: PlanSet[][]) => plan.map((s) => summarize(s).kg);

test('sube el peso cuando el salto es realista, baja el RIR, descarga y el bloque siguiente continúa', () => {
  const plan = generate(base, weeks, 'weight_reps', null);
  assert.deepEqual(tops(plan), [60, 60, 62.5, 57.5, 62.5, 62.5]);
  assert.deepEqual(plan.map((s) => summarize(s).rir), [3, 2, 1, 3, 3, 1]);
  assert.deepEqual(plan.map((s) => summarize(s).sets), [4, 4, 4, 2, 4, 4]);
  assert.ok(plan.every((s) => s[0].loadValue === 30 && s[0].rir === null)); // el calentamiento no progresa
  assert.equal(plan[2][3].loadValue, 52.5); // los back-off suben lo mismo
});

test('ejercicios asistidos: progresar es quitar ayuda; sin peso, no se inventa', () => {
  assert.deepEqual(tops(generate([set({ loadValue: 20 })], weeks, 'bodyweight_assisted_reps', null)), [20, 17.5, 15, 17.5, 10, 5]);
  assert.deepEqual(tops(generate([set({ loadValue: null })], weeks, 'reps_only', null)), Array(6).fill(null));
  const [plank] = generate([set({ repsMin: null, repsMax: null, loadValue: null, durationSeconds: 60 })], weeks, 'duration', null);
  assert.equal(plank[0].rir, null);
});

test('cambiar el incremento no toca las semanas anteriores', () => {
  const plan = generate(base, weeks, 'weight_reps', null);
  assert.deepEqual(tops(restep(plan, weeks, 2, 1.25, 'weight_reps')), [60, 60, 61.25, 55, 62.5, 63.75]);
  assert.deepEqual(tops(restep(plan, weeks, 4, 1.25, 'weight_reps')), [60, 60, 62.5, 57.5, 63.75, 65]);
});

test('editar una semana conserva calentamiento y back-offs', () => {
  const out = applyEdit(base, { week: 1, kg: 65, sets: 5, repsMin: 5, repsMax: 5, rir: 2 });
  assert.deepEqual(out.map((s) => s.loadValue), [30, 65, 65, 55, 55, 55]);
  assert.deepEqual(summarize(out), { sets: 5, kg: 65, repsMin: 5, repsMax: 5, setReps: Array(5).fill({ min: 5, max: 5 }), rir: 2 });
  assert.equal(out[0].repsMin, 6);
  assert.deepEqual(applyEdit(base, { week: 1, sets: 1 }).map((s) => s.loadValue), [30, 60]);
  assert.equal(summarize(applyEdit([set({ loadValue: null })], { week: 1, kg: 10 })).kg, 10);
});

const season = (over: Partial<Progression>[]) => weekRules(over.map((o) => ({ weeks: 4, progression: { ...rules, stepWeeks: 2, ...o } })));

test('macrociclo de fuerza: suben los sets, después el peso, y el pico descansa con menos sets', () => {
  const w = season([{ mode: 'reps', setsEndPct: 120 }, { mode: 'percent', mainOnly: true, pctStart: 75, pctEnd: 85 }, { mode: 'percent', mainOnly: true, pctStart: 85, pctEnd: 92, setsStartPct: 60, setsEndPct: 60 }, { mode: 'reps' }]);
  const press = generate(Array(4).fill(set({ loadValue: 80 })), w, 'weight_reps', 101.5);
  assert.deepEqual(press.map((s) => summarize(s).sets), [4, 4, 5, 3, 4, 4, 4, 2, 2, 2, 2, 1, 4, 4, 4, 2]);
  // El bloque pesado parte del máximo ganado en el anterior (82,5 x 8 = 104,5), y al volver a acumular se retoma el peso de entonces.
  assert.deepEqual(tops(press), [80, 80, 82.5, 75, 77.5, 82.5, 90, 80, 90, 92.5, 95, 85, 85, 85, 87.5, 80]);
  assert.deepEqual(reps(press)[12], [6, 8]);
  // Un accesorio no va por %: sigue por reps.
  const lateral = generate(Array(3).fill(set({ loadValue: 10, repsMin: 12, repsMax: 15 })), w, 'weight_reps', 15);
  assert.ok(tops(lateral).every((kg) => kg! <= 12.5));
  assert.equal(rulesFor(w, [set({ repsMin: 12 })], 'weight_reps')[4].pct, null);
  assert.equal(rulesFor(w, base, 'weight_reps')[4].pct, 75);
});

test('microciclo de descarga y mantenimiento: ni sube el peso ni quedan ejercicios sin sets', () => {
  const [easy] = generate(base, weekRules([{ weeks: 1, progression: rules }]), 'weight_reps', null);
  assert.deepEqual([summarize(easy).kg, summarize(easy).sets], [55, 2]);
  const keep = generate([set({ loadValue: 100 })], weekRules([{ weeks: 8, progression: { ...rules, mode: 'hold', deload: false, setsStartPct: 60, setsEndPct: 60 } }]), 'weight_reps', null);
  assert.deepEqual([...new Set(tops(keep))], [100]);
  assert.ok(keep.every((s) => summarize(s).sets === 1));
  assert.deepEqual(restep([easy], weekRules([{ weeks: 1, progression: rules }]), 1, 2.5, 'weight_reps'), [easy]);
});

const cycle: Progression = {
  ...rules,
  mode: 'reps',
  stepWeeks: 2,
  cycle: { normal: { weeks: 1, setsPct: 100, rir: 3, pct: 75 }, load: { weeks: 3, setsPct: 120, rir: 1, pct: 80, pctStep: 2.5 }, deload: { weeks: 1, setsPct: 50, rir: 4, pct: 65 } },
};
const four = Array(4).fill(set({ loadValue: 80 }));

test('tipos de semana: la normal repite, la carga sube y la descarga baja; el mesociclo siguiente continúa', () => {
  const w = weekRules([{ weeks: 5, progression: cycle }, { weeks: 5, progression: cycle }]);
  assert.deepEqual(w.slice(0, 5).map((r) => [r.kind, r.rir]), [['normal', 3], ['load', 1], ['load', 1], ['load', 1], ['deload', 4]]);
  const plan = generate(four, w, 'weight_reps', null);
  assert.deepEqual(tops(plan), [80, 80, 82.5, 82.5, 75, 82.5, 85, 85, 87.5, 80]);
  assert.deepEqual(reps(plan).slice(0, 7), [[6, 8], [7, 9], [6, 8], [7, 9], [6, 8], [7, 9], [6, 8]]);
  assert.deepEqual(plan.slice(0, 5).map((s) => summarize(s).sets), [4, 5, 5, 5, 2]);
  // Por peso, solo suben las semanas de carga; 2,5 kg en 100 es un salto realista cada semana.
  const hundred = four.map((s) => ({ ...s, loadValue: 100 }));
  assert.deepEqual(tops(generate(hundred, weekRules([{ weeks: 5, progression: { ...cycle, mode: 'weight' } }]), 'weight_reps', null)), [100, 102.5, 105, 107.5, 97.5]);
  // Por %, cada tipo tiene el suyo, también la descarga.
  const pct = weekRules([{ weeks: 5, progression: { ...cycle, mode: 'percent' } }]);
  assert.deepEqual(pct.map((r) => r.pct), [75, 80, 82.5, 85, 65]);
  const heavy = generate(four, pct, 'weight_reps', 100);
  assert.deepEqual(tops(heavy), [75, 80, 82.5, 85, 65]);
  assert.deepEqual(reps(heavy)[4], [6, 8]);
  // Un accesorio va por reps, y su semana normal también repite.
  const lateral = generate(Array(3).fill(set({ loadValue: 10, repsMin: 12, repsMax: 15 })), weekRules([{ weeks: 5, progression: cycle }, { weeks: 5, progression: { ...cycle, mode: 'percent', mainOnly: true } }]), 'weight_reps', 15);
  assert.deepEqual(reps(lateral).slice(4, 7), [[12, 15], [15, 18], [16, 19]]);
});

test('cambios antes de guardar: valen para una semana o las siguientes, y se conservan si cambian las reglas', () => {
  const w = weekRules([{ weeks: 5, progression: cycle }]);
  const plan = generate(four, w, 'weight_reps', null);
  assert.deepEqual(tops(applyPlanEdits(plan, w, [{ week: 3, onward: false, kg: 90 }])), [80, 80, 90, 82.5, 75]);
  const onward = applyPlanEdits(plan, w, [{ week: 3, onward: true, kg: 90, reps: 5, sets: 4, rir: 0 }]);
  assert.deepEqual(tops(onward), [80, 80, 90, 90, 82.5]);
  assert.deepEqual(reps(onward), [[6, 8], [7, 9], [5, 7], [6, 8], [5, 7]]);
  assert.deepEqual(onward.map((s) => summarize(s).sets), [4, 5, 4, 4, 2]);
  assert.deepEqual(onward.map((s) => summarize(s).rir), [3, 1, 0, 0, 4]);
  const other = weekRules([{ weeks: 5, progression: { ...cycle, mode: 'weight' } }]);
  assert.equal(tops(applyPlanEdits(generate(four, other, 'weight_reps', null), other, [{ week: 3, onward: false, kg: 90 }]))[2], 90);
  const back = (onward: boolean) => tops(applyPlanEdits(plan, w, [{ week: 2, onward: true, kg: 90 }, { week: 4, onward, reset: true }]));
  assert.deepEqual([back(false), back(true)], [[80, 90, 92.5, 82.5, 85], [80, 90, 92.5, 82.5, 75]]);
  assert.equal(applyPlanEdits(plan, w, [{ week: 9, onward: true, kg: 90 }]), plan);
});

test('ajuste rápido: una semana o todas las que siguen, sin perder pirámides ni descargas', () => {
  const plan = generate(base, weeks, 'weight_reps', null);
  const by = { week: 3, kg: 2.5, reps: -1, sets: 1 };
  const one = shiftWeeks(plan, weeks, { ...by, onward: false });
  assert.deepEqual(tops(one), [60, 60, 65, 57.5, 62.5, 62.5]);
  assert.deepEqual(one[2].map((s) => [s.loadValue, s.repsMin]), [[30, 6], [65, 5], [65, 5], [55, 5], [55, 5], [55, 5]]);
  const all = shiftWeeks(plan, weeks, { ...by, onward: true });
  assert.deepEqual(tops(all), [60, 60, 65, 60, 65, 65]);
  assert.deepEqual(all.map((s) => summarize(s).sets), [4, 4, 5, 2, 5, 5]);
  assert.equal(shiftWeeks(plan, weeks, { week: 1, onward: false, kg: -500, reps: -50, sets: -9 })[0][1].repsMin, 1);
  assert.equal(all[0], plan[0]); // lo que no cambia es el mismo objeto: así no se reescribe
});

test('a Hevy viajan reps fijas o rango, con las notas del usuario y sin añadir otras', () => {
  const remote = { exercises: [{ index: 0, title: 'X', exercise_template_id: 'x', pinned_notes: [{ content: 'Codos adentro' }] }] };
  const [e] = bodyFromPlan([{ hevyTemplateId: 'x', supersetId: null, restSeconds: 90, sets: [set({ rir: 2 }), set({ repsMin: 5, repsMax: 5 })] }], remote);
  assert.deepEqual(e.pinned_notes, [{ content: 'Codos adentro' }]);
  assert.deepEqual([e.sets[0].reps, e.sets[0].rep_range], [null, { start: 6, end: 8 }]);
  assert.equal(e.sets[1].reps, 5);
  assert.ok(!('rep_range' in e.sets[1])); // Hevy rechaza null
});

const reps = (plan: PlanSet[][]) => plan.map((s) => [summarize(s).repsMin, summarize(s).repsMax]);

test('por reps: suman cada semana y, al subir el peso, vuelven al inicio', () => {
  const w = weekRules([{ weeks: 6, progression: { ...rules, mode: 'reps' } }, { weeks: 1, progression: { ...rules, deload: false } }]);
  const plan = generate(base, w, 'weight_reps', null);
  assert.deepEqual(tops(plan), [60, 60, 60, 62.5, 62.5, 57.5, 65]);
  assert.deepEqual(reps(plan), [[6, 8], [7, 9], [8, 10], [6, 8], [7, 9], [6, 8], [6, 8]]);
  assert.equal(plan[1][0].repsMin, 6); // el calentamiento no cambia
  // Cambiar el incremento respeta cuándo sube el peso.
  assert.deepEqual(tops(restep(plan, w, 1, 5, 'weight_reps')), [60, 60, 60, 65, 65, 57.5, 65]);
  // Sin peso que subir, las reps no vuelven atrás.
  assert.deepEqual(reps(generate([set({ loadValue: null, repsMin: 10, repsMax: 10 })], w, 'reps_only', null)).map(([n]) => n), [10, 11, 12, 13, 14, 14, 14]);
});

test('por % de 1RM: el peso sale del máximo y cambiarlo recalcula solo lo que falta', () => {
  const w = weekRules([{ weeks: 4, progression: { ...rules, mode: 'percent' } }, { weeks: 1, progression: { ...rules, deload: false } }]);
  assert.equal(estimateOneRepMax(base, 'weight_reps'), 76);
  assert.equal(estimateOneRepMax([set({ repsMin: 1, repsMax: 1, loadValue: 100 })], 'weight_reps'), 100);
  assert.equal(estimateOneRepMax(base, 'bodyweight_assisted_reps'), null);
  const plan = generate(base, w, 'weight_reps', 100);
  assert.deepEqual(tops(plan), [70, 75, 80, 72.5, 80]);
  assert.deepEqual(plan[0].map((s) => s.loadValue), [30, 70, 70, 60, 60]); // los back-offs conservan la diferencia
  assert.deepEqual(tops(repercent(plan, w, 2, 120)), [70, 90, 95, 85, 80]);
  assert.deepEqual(tops(restep(plan, w, 1, 1.25, 'weight_reps')), [70, 75, 80, 72.5, 81.25]);
  // Donde no hay 1RM, el peso de la rutina se mantiene.
  assert.deepEqual(tops(generate([set({ loadValue: 20 })], w, 'bodyweight_assisted_reps', null)), [20, 20, 20, 22.5, 17.5]);
});

test('ejercicios livianos: el salto espera a ser realista y no hay pesos raros', () => {
  const lateral = [set({ repsMin: 12, repsMax: 12, loadValue: 10 })];
  const long = (p: Partial<Progression>) => weekRules([{ weeks: 12, progression: { ...rules, deload: false, stepWeeks: 2, ...p } }]);
  assert.deepEqual(tops(generate(lateral, long({}), 'weight_reps', null)), [...Array(10).fill(10), 12.5, 12.5]);
  assert.deepEqual(tops(generate(lateral, long({ stepKg: 1.25 }), 'weight_reps', null)), [...Array(5).fill(10), ...Array(5).fill(11.25), 12.5, 12.5]);
  // Por reps, siguen subiendo mientras el peso espera.
  const byReps = generate(lateral, long({ mode: 'reps' }), 'weight_reps', null);
  assert.deepEqual(reps(byReps).map(([n]) => n), [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 12, 13]);
  // Volver a pedir 2,5 kg desde la pantalla del ejercicio no reabre los saltos semanales.
  assert.deepEqual(tops(restep(generate(lateral, long({}), 'weight_reps', null), long({}), 1, 2.5, 'weight_reps')), [...Array(10).fill(10), 12.5, 12.5]);
  // Una rutina que ya trae 44 kg empieza en 44 y sube a un múltiplo de 2,5.
  assert.deepEqual([...new Set(tops(generate([set({ loadValue: 44 })], long({}), 'weight_reps', null)))].slice(0, 3), [44, 47.5, 50]);
  // Con reps distintas el máximo sale del set con menos reps, donde la fórmula falla menos.
  assert.equal(estimateOneRepMax([set({ repsMin: 25, repsMax: 25, loadValue: 15 }), set({ repsMin: 12, repsMax: 12, loadValue: 15 })], 'weight_reps'), 21);
});

test('por % de 1RM: las reps bajan a las que permite el peso', () => {
  const percent = { ...rules, mode: 'percent' as const };
  const w = weekRules([{ weeks: 4, progression: percent }, { weeks: 1, progression: { ...rules, deload: false } }, { weeks: 1, progression: { ...percent, deload: false } }]);
  const high = generate([set({ setType: 'warmup', repsMin: 30, repsMax: 30, loadValue: 20 }), set({ repsMin: 28, repsMax: 28 })], w, 'weight_reps', 100);
  // 70, 75 y 80 % admiten 12, 10 y 7 reps; menos RIR 3, 2 y 1. La descarga y el bloque por peso siguen desde ahí.
  assert.deepEqual(reps(high).map(([n]) => n), [9, 8, 6, 6, 6, 9]);
  assert.ok(high.every((s) => s[0].repsMin === 30)); // el calentamiento no cambia
  assert.deepEqual(reps(generate([set({ repsMin: 5, repsMax: 5 })], w, 'weight_reps', 100)).map(([n]) => n), [5, 5, 5, 5, 5, 5]); // nunca suben
  assert.deepEqual(reps(generate([set()], w, 'weight_reps', 100))[2], [6, 6]);
});

test('series por músculo y kilos de la semana: sin calentamiento ni pesos que no son la carga', () => {
  const e = (muscle: string | null, sets: PlanSet[], type = 'weight_reps') => ({ muscle, sets, type });
  const week = [e('triceps', [set()]), e('chest', base), e(null, [set({ loadValue: 20 })], 'bodyweight_assisted_reps'), e('chest', [set({ repsMin: 5, repsMax: 5 })]), e('biceps', [set({ setType: 'warmup' })])];
  assert.deepEqual(setsByMuscle(week), [{ muscle: 'chest', sets: 5 }, { muscle: 'other', sets: 1 }, { muscle: 'triceps', sets: 1 }]);
  assert.equal(tonnage(week), 60 * 7 + (60 + 60 + 50 + 50) * 7 + 60 * 5);
});
