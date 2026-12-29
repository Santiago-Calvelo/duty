import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accessoryByDefault, applyEdit, applyKind, applyPlanEdits, averagePct, bodyFromPlan, climbUnit, estimateOneRepMax, generate, generateByType, plateKg, repercent, restep, retarget, rulesByTag, rulesFor, setsByMuscle, shiftWeeks, summarize, tonnage, weekRules, type PlanSet, type Progression } from './plan';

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
  mainOnly: true,
  cycle: { normal: { weeks: 1, setsPct: 100, rir: 3, pct: 75 }, load: { weeks: 3, setsPct: 120, rir: 1, pct: 80, pctStep: 2.5, reps: 1 }, deload: { weeks: 1, setsPct: 50, rir: 4, pct: 65, reps: -2 } },
};
const byWeight: Progression = { ...cycle, mode: 'weight', cycle: { ...cycle.cycle!, load: { ...cycle.cycle!.load, setsPct: 100, reps: -1 }, deload: { ...cycle.cycle!.deload, reps: 0 } } };
const byPercent: Progression = { ...byWeight, mode: 'percent' };
const four = Array(4).fill(set({ loadValue: 80 }));
const heavy = Array(4).fill(set({ loadValue: 100 }));
const typed = (p: Progression, sets: PlanSet[], { blocks = 2, type = 'weight_reps', max = null, accessory = false }: { blocks?: number; type?: string; max?: number | null; accessory?: boolean } = {}) =>
  generateByType(sets, weekRules(Array.from({ length: blocks }, () => ({ weeks: 5, progression: p }))), type, max, accessory);
const five = (kg: number, n: number): PlanSet[] => Array(5).fill(set({ loadValue: kg, repsMin: n, repsMax: n + 2 }));
const counts = (plan: PlanSet[][]) => plan.map((s) => summarize(s).sets);
const lows = (plan: PlanSet[][]) => plan.map((s) => summarize(s).repsMin);

test('por reps: el peso no se mueve en el mesociclo y el siguiente arranca un paso arriba con las reps del inicio', () => {
  const plan = typed(cycle, four);
  assert.deepEqual(tops(plan), [80, 80, 80, 80, 80, 82.5, 82.5, 82.5, 82.5, 82.5]);
  assert.deepEqual(reps(plan).slice(0, 6), [[6, 8], [7, 9], [8, 10], [9, 11], [4, 6], [6, 8]]);
  assert.deepEqual(counts(plan).slice(0, 5), [4, 5, 5, 5, 2]);
  assert.deepEqual(plan.slice(0, 5).map((s) => summarize(s).rir), [3, 1, 1, 1, 4]);
  // Las reps también se restan, y nunca bajan de una.
  assert.deepEqual(lows(typed({ ...cycle, cycle: { ...cycle.cycle!, load: { ...cycle.cycle!.load, reps: -3 } } }, four)).slice(0, 5), [6, 3, 1, 1, 4]);
});

test('los sets de un tipo de semana son de más o de menos que en la rutina, y queda al menos uno', () => {
  const c = cycle.cycle!;
  const by = (load: number, deload: number): Progression => ({ ...cycle, cycle: { normal: { ...c.normal, setsPct: undefined, sets: 0 }, load: { ...c.load, setsPct: undefined, sets: load }, deload: { ...c.deload, setsPct: undefined, sets: deload } } });
  assert.deepEqual(counts(typed(by(1, -2), four)).slice(0, 5), [4, 5, 5, 5, 2]);
  assert.deepEqual(counts(typed(by(1, -2), four.slice(0, 2))).slice(0, 5), [2, 3, 3, 3, 1]);
  assert.deepEqual(counts(typed(by(1, -2), four, { accessory: true })).slice(0, 5), [4, 4, 4, 4, 2]); // los extra son para los principales
});

test('en libras, los pesos propuestos son múltiplos del salto en libras', () => {
  const kg = (lbs: number) => Math.round(lbs * 4535.9237) / 1e4;
  const lbs = (plan: PlanSet[][]) => tops(plan).map((n) => Math.round((n! / 0.45359237) * 10) / 10);
  const inLbs = (p: Progression, step: number): Progression => ({ ...p, unit: 'lbs', stepKg: kg(step) });
  const bench = Array(4).fill(set({ loadValue: kg(225) }));
  assert.deepEqual(lbs(typed(inLbs(byWeight, 5), bench)), [225, 230, 235, 240, 215, 230, 235, 240, 245, 220]);
  assert.deepEqual(lbs(typed(inLbs(byWeight, 2.5), bench, { blocks: 1 })), [225, 227.5, 230, 232.5, 210]);
  assert.ok(lbs(typed(inLbs(byPercent, 5), bench, { max: kg(285) })).every((n) => n % 5 === 0));
  assert.deepEqual([plateKg(inLbs(rules, 5)), plateKg(inLbs(rules, 2.5)), plateKg(rules)], [2.268, 1.134, 2.5]);
});

test('por peso: las reps quedan iguales o bajan; si el salto espera, suben ellas', () => {
  const plan = typed(byWeight, heavy);
  assert.deepEqual(tops(plan), [100, 102.5, 105, 107.5, 97.5, 102.5, 105, 107.5, 110, 100]);
  assert.deepEqual(reps(plan).slice(0, 5), [[6, 8], [5, 7], [5, 7], [5, 7], [6, 8]]);
  assert.deepEqual(counts(plan).slice(0, 5), [4, 4, 4, 4, 2]);
  const bench = typed(byWeight, four, { blocks: 1 });
  assert.deepEqual([tops(bench), lows(bench)], [[80, 80, 82.5, 85, 77.5], [6, 7, 5, 5, 6]]);
  // Un ejercicio liviano no llega al salto en el mesociclo: progresa por reps y el siguiente empieza una rep arriba.
  const light = typed(byWeight, [set({ loadValue: 10, repsMin: 10, repsMax: 10 })], { blocks: 4 });
  assert.deepEqual(tops(light).filter((_, i) => i % 5 === 0), [10, 10, 10, 12.5]);
  assert.deepEqual(lows(light).filter((_, i) => i % 5 === 0), [10, 11, 12, 10]);
});

test('por %: las reps son las que permiten el % y el RIR, y cada mesociclo pesa más que el anterior', () => {
  const plan = typed(byPercent, heavy, { max: 126.5 });
  assert.deepEqual(tops(plan), [95, 100, 105, 107.5, 82.5, 97.5, 105, 107.5, 110, 85]);
  assert.deepEqual(reps(plan).slice(0, 5), [[6, 6], [6, 6], [5, 5], [4, 4], [6, 8]]);
  tops(plan).slice(0, 5).forEach((kg, i) => assert.ok(tops(plan)[i + 5]! > kg!));
});

test('ningún modo sube el peso y las reps en la misma semana, ni descarga con más que una normal', () => {
  const bases = [five(27.5, 8), five(44, 6), five(80, 6), five(100, 5), five(142.5, 3), five(12, 11), five(60, 1)];
  for (const mode of [cycle, byWeight, byPercent]) {
    for (const sets of bases) {
      for (const accessory of [false, true]) {
        const plan = typed(mode, sets, { blocks: 6, max: estimateOneRepMax(sets, 'weight_reps'), accessory });
        const all = plan.map(summarize);
        all.forEach((now, i) => {
          const before = all[i - 1];
          // Tras una descarga se compara con la última semana que no lo es.
          if (i && i % 5) assert.ok(!(now.kg! > before.kg! && now.repsMax! > before.repsMax!), `${mode.mode} ${sets[0].loadValue} semana ${i + 1}`);
          if (i % 5 === 4) assert.ok(now.kg! <= Math.min(all[i - 1].kg!, all[i - 4].kg!) && now.sets <= all[i - 4].sets && now.rir! >= all[i - 4].rir!);
          if (i >= 5 && i % 5 === 0) assert.ok(now.kg! > all[i - 5].kg! || now.repsMin! >= all[i - 5].repsMin!);
          assert.ok(now.repsMin! >= 1);
        });
      }
    }
  }
});

test('complementarios: la carga no los toca, o solo suman reps', () => {
  const lateral = Array(4).fill(set({ loadValue: 10, repsMin: 12, repsMax: 15 }));
  assert.equal(accessoryByDefault(lateral), true);
  assert.equal(accessoryByDefault(four), false);
  for (const mode of [cycle, byWeight, byPercent]) {
    const same = typed(mode, lateral, { blocks: 1, max: 14, accessory: true });
    assert.deepEqual([tops(same).slice(0, 4), lows(same).slice(0, 4), counts(same)], [[10, 10, 10, 10], [12, 12, 12, 12], [4, 4, 4, 4, 2]]);
    assert.deepEqual(same.map((s) => summarize(s).rir), [3, 3, 3, 3, 4]);
    const more = typed({ ...mode, cycle: { ...mode.cycle!, accessories: 'reps' } }, lateral, { blocks: 1, max: 14, accessory: true });
    assert.deepEqual([tops(more).slice(0, 4), lows(more).slice(0, 4), counts(more)], [[10, 10, 10, 10], [12, 13, 14, 15], [4, 4, 4, 4, 2]]);
  }
});

test('asistidos, peso corporal y por tiempo', () => {
  const assisted = typed(byWeight, [set({ loadValue: 20 })], { type: 'bodyweight_assisted_reps' });
  assert.deepEqual(tops(assisted).slice(0, 6), [20, 17.5, 15, 12.5, 20, 17.5]); // menos ayuda es más carga; la descarga la devuelve
  assert.ok(lows(assisted).slice(1, 4).every((n) => n === 5));
  // Sin ayuda que quitar, suben las reps.
  assert.deepEqual(lows(typed(byWeight, [set({ loadValue: 2.5 })], { blocks: 1, type: 'bodyweight_assisted_reps' })), [6, 5, 6, 7, 6]);
  for (const mode of [cycle, byWeight, byPercent]) {
    const pullUp = typed(mode, [set({ loadValue: null })], { type: 'reps_only' });
    assert.deepEqual([tops(pullUp)[0], lows(pullUp).slice(0, 4), lows(pullUp)[5]], [null, [6, 7, 8, 9], 7]);
    const plank = typed(mode, Array(4).fill(set({ repsMin: null, repsMax: null, loadValue: null, durationSeconds: 60 })), { blocks: 1, type: 'duration' });
    assert.deepEqual([counts(plank), plank.every((s) => s[0].durationSeconds === 60 && s[0].rir == null)], [[4, 4, 4, 4, 2], true]);
  }
});

test('un mesociclo sin semanas de carga mantiene', () => {
  const keep = { ...cycle, cycle: { ...cycle.cycle!, normal: { ...cycle.cycle!.normal, weeks: 4 }, load: { ...cycle.cycle!.load, weeks: 0 } } };
  const plan = typed(keep, four);
  assert.deepEqual([tops(plan), lows(plan)[5]], [Array(10).fill(80), 6]);
});

test('cambiar el salto o el 1RM después de crear el programa respeta las mismas reglas', () => {
  const weeks = weekRules([{ weeks: 5, progression: byWeight }]);
  const plan = generateByType(four, weeks, 'weight_reps', null, false);
  const small = generateByType(four, weeks.map((w) => ({ ...w, rules: { ...w.rules, stepKg: 1.25 } })), 'weight_reps', null, false);
  const after = retarget(plan, weeks, small, 2, 'step');
  assert.deepEqual([tops(after), lows(after)], [[80, 80, 81.25, 82.5, 73.75], [6, 7, 5, 5, 6]]);
  const pct = weekRules([{ weeks: 5, progression: byPercent }]);
  const next = retarget(generateByType(heavy, pct, 'weight_reps', 120, false), pct, generateByType(heavy, pct, 'weight_reps', 130, false), 3, 'oneRepMax');
  assert.deepEqual(tops(next), [90, 95, 107.5, 110, 85]);
});

test('cambios antes de guardar: valen para una semana o las siguientes, y se conservan si cambian las reglas', () => {
  const w = weekRules([{ weeks: 5, progression: cycle }]);
  const plan = generateByType(four, w, 'weight_reps', null, false);
  assert.deepEqual(tops(applyPlanEdits(plan, w, [{ week: 3, onward: false, kg: 90 }])), [80, 80, 90, 80, 80]);
  const onward = applyPlanEdits(plan, w, [{ week: 3, onward: true, kg: 90, reps: 5, sets: 4, rir: 0 }]);
  assert.deepEqual(tops(onward), [80, 80, 90, 90, 90]);
  assert.deepEqual(reps(onward), [[6, 8], [7, 9], [5, 7], [6, 8], [1, 3]]);
  assert.deepEqual(onward.map((s) => summarize(s).sets), [4, 5, 4, 4, 2]);
  assert.deepEqual(onward.map((s) => summarize(s).rir), [3, 1, 0, 0, 4]);
  assert.equal(applyPlanEdits(plan, w, [{ week: 5, onward: false, rir: 1.2 }])[4][0].rir, 1.2);
  const other = weekRules([{ weeks: 5, progression: byWeight }]);
  assert.equal(tops(applyPlanEdits(generateByType(four, other, 'weight_reps', null, false), other, [{ week: 3, onward: false, kg: 90 }]))[2], 90);
  const back = (onward: boolean) => tops(applyPlanEdits(plan, w, [{ week: 2, onward: true, kg: 90 }, { week: 4, onward, reset: true }]));
  assert.deepEqual([back(false), back(true)], [[80, 90, 90, 80, 90], [80, 90, 90, 80, 80]]);
  assert.equal(applyPlanEdits(plan, w, [{ week: 9, onward: true, kg: 90 }]), plan);
});

const kindWeeks = (over: Partial<Progression>[]) => weekRules(over.map((o) => ({ weeks: 5, progression: { ...cycle, ...o } })));
const target = (s: PlanSet) => ({ ...s, kg: s.loadValue });

test('editar un tipo de semana: la primera queda como se escribió y las demás conservan su diferencia', () => {
  const w = kindWeeks([{}, {}]);
  const plan = generateByType([set({ setType: 'warmup', loadValue: 40 }), ...four], w, 'weight_reps', null, false);
  const before = JSON.stringify(plan);
  // Semana 2, la primera de carga: otro calentamiento, el primer set más pesado y un set más.
  const sets = [{ ...target(plan[1][0]), kg: 50 }, { ...target(plan[1][1]), kg: 90, repsMin: 5, repsMax: 5, rir: 0 }, ...plan[1].slice(2).map(target), { ...target(plan[1][2]), kg: 70 }];
  const out = applyKind(plan, w, { week: 2, onward: false, kind: { sets } });
  assert.deepEqual(out[1].map((s) => s.loadValue), [50, 90, 80, 80, 80, 80, 70]);
  assert.deepEqual(out[2].map((s) => s.loadValue), [50, 90, 80, 80, 80, 80, 70]);
  assert.deepEqual([out[1][1].repsMin, out[2][1].repsMin, out[3][1].repsMax], [5, 6, 7]); // siguen subiendo una rep por semana
  assert.deepEqual(out[3].map((s) => s.rir), [null, 0, 1, 1, 1, 1, 1]);
  for (const i of [0, 4, 5, 6, 7, 8, 9]) assert.equal(out[i], plan[i]); // las otras semanas y el otro mesociclo
  assert.equal(JSON.stringify(plan), before);
  // Desde una semana ya empezada, las anteriores no se tocan.
  const later = applyKind(plan, w, { week: 3, onward: false, kind: { sets: plan[2].map(target).map((s) => ({ ...s, kg: 100 })) } });
  assert.deepEqual(tops(later).slice(0, 5), [80, 80, 100, 100, 80]);
});

test('editar un tipo de semana: el salto que se elige es parejo y también puede ir a los mesociclos que siguen', () => {
  const w = kindWeeks([{ mode: 'weight' }, { mode: 'weight' }]);
  const plan = generateByType(four, w, 'weight_reps', null, false);
  const sets = plan[1].map(target).map((s) => ({ ...s, kg: 90 }));
  const kg = applyKind(plan, w, { week: 2, onward: true, kind: { sets, step: { kg: 2.5 } } });
  const next = tops(plan)[6]! + 90 - tops(plan)[1]!;
  assert.deepEqual(tops(kg), [80, 90, 92.5, 95, tops(plan)[4], tops(plan)[5], next, next + 2.5, next + 5, tops(plan)[9]]);
  assert.deepEqual(reps(kg)[3], reps(kg)[1]);
  const byReps = kindWeeks([{}]);
  const own = generateByType(four, byReps, 'weight_reps', null, false);
  const kind = { sets: own[1].map(target) };
  assert.deepEqual(reps(applyKind(own, byReps, { week: 2, onward: false, kind: { ...kind, step: { reps: 2 } } })).slice(1, 4), [[7, 9], [9, 11], [11, 13]]);
  // Un salto de otra unidad es de antes de cambiar el modo: no vale.
  assert.deepEqual(applyKind(own, byReps, { week: 2, onward: false, kind: { ...kind, step: { kg: 5 } } }), own);
  // Asistidos: el salto quita ayuda.
  const help = [set({ loadValue: 20 })];
  assert.deepEqual(tops(applyKind(generateByType(help, w, 'bodyweight_assisted_reps', null, false), w, { week: 2, onward: false, kind: { sets: help.map(target), step: { kg: 5 } } }, { type: 'bodyweight_assisted_reps', oneRepMax: null })).slice(1, 4), [20, 15, 10]);
});

test('editar un tipo de semana por % de 1RM: el salto es de % y las reps bajan si no entran', () => {
  const w = kindWeeks([{ mode: 'percent' }]);
  const plan = generateByType(four, w, 'weight_reps', 100, false);
  const sets = [target(set({ loadValue: 80, repsMin: 6, repsMax: 6, rir: 1 }))];
  const out = applyKind(plan, w, { week: 2, onward: false, kind: { sets, step: { pct: 5 } } }, { type: 'weight_reps', oneRepMax: 100 });
  assert.deepEqual(tops(out).slice(1, 4), [80, 85, 90]);
  assert.deepEqual(reps(out).slice(1, 4), [[6, 6], [4, 4], [2, 2]]);
  const half = applyKind(plan, w, { week: 2, onward: false, kind: { sets: sets.map((s) => ({ ...s, rir: 1.5 })), step: { pct: 5 } } }, { type: 'weight_reps', oneRepMax: 100 });
  assert.deepEqual(reps(half).slice(1, 4), [[6, 6], [3, 3], [1, 1]]); // las reps son enteras
  assert.equal(climbUnit(w[1], plan[1], 100), 'pct');
  assert.equal(climbUnit(kindWeeks([{ mode: 'weight' }])[1], plan[1], 100), 'kg');
  assert.equal(climbUnit(kindWeeks([{ mode: 'weight' }])[1], [set({ loadValue: null })], null), 'reps');
  assert.equal(climbUnit(w[1], [set({ loadValue: null, repsMin: null, repsMax: null, durationSeconds: 60 })], null), null);
});

test('la unidad que sube es la del plan: reps sin 1RM y en los complementarios que solo suman reps', () => {
  const [byPct] = [kindWeeks([{ mode: 'percent' }])];
  assert.equal(climbUnit(byPct[1], [set({ loadValue: 20 })], null), 'reps');
  const onlyReps = kindWeeks([{ mode: 'weight', cycle: { ...cycle.cycle!, accessories: 'reps' } }]);
  const tagged = rulesByTag(onlyReps, true);
  const light = [set({ loadValue: 10, repsMin: 12, repsMax: 12 })];
  const plan = generateByType(light, onlyReps, 'weight_reps', null, true);
  assert.deepEqual([tops(plan).slice(0, 4), reps(plan).slice(0, 4).map((r) => r[0])], [[10, 10, 10, 10], [12, 13, 14, 15]]);
  assert.equal(climbUnit(tagged[1], plan[1], null), 'reps');
  assert.deepEqual(reps(applyKind(plan, tagged, { week: 2, onward: false, kind: { sets: plan[1].map(target), step: { reps: 2 } } })).slice(1, 4).map((r) => r[0]), [13, 15, 17]);
});

test('editar un tipo de semana no borra lo que otra semana tiene de más o de menos', () => {
  const w = kindWeeks([{}, {}]);
  const warmup = set({ setType: 'warmup', loadValue: 40 });
  // Un peso escrito solo en la semana 3, en un ejercicio sin peso.
  const free = generateByType([set({ loadValue: null })], w, 'bodyweight_reps', null, false).map((sets, i) => (i === 2 ? sets.map((s) => ({ ...s, loadValue: 10 })) : sets));
  const same = applyKind(free, w, { week: 2, onward: false, kind: { sets: free[1].map(target) } });
  assert.deepEqual(same, free);
  const more = applyKind(free, w, { week: 2, onward: false, kind: { sets: free[1].map(target).map((s) => ({ ...s, repsMin: s.repsMin! + 1 })) } });
  assert.deepEqual([more[2][0].loadValue, more[2][0].repsMin], [10, free[2][0].repsMin! + 1]);
  // La normal del mesociclo 2 (semana 6) tiene otro calentamiento y un set más liviano.
  const kgs = (own: PlanSet[], edit: (sets: ReturnType<typeof target>[]) => ReturnType<typeof target>[]) => {
    const plan = Array.from({ length: 10 }, (_, i) => (i === 5 ? own : [warmup, set({ loadValue: 80 }), set({ loadValue: 80 })]));
    return applyKind(plan, w, { week: 1, onward: true, kind: { sets: edit(plan[0].map(target)) } })[5].map((s) => [s.setType, s.loadValue]);
  };
  const up = (sets: ReturnType<typeof target>[]) => sets.map((s) => (s.setType === 'warmup' ? s : { ...s, kg: s.kg! + 2 }));
  const extra = [warmup, { ...warmup, loadValue: 60 }, set({ loadValue: 81 }), set({ loadValue: 81 }), set({ setType: 'dropset', loadValue: 60 })];
  assert.deepEqual(kgs(extra, up), [['warmup', 40], ['warmup', 60], ['normal', 83], ['normal', 83], ['dropset', 62]]);
  assert.deepEqual(kgs(extra, (sets) => [...sets, { ...sets[2], kg: 70 }]), [['warmup', 40], ['warmup', 60], ['normal', 81], ['normal', 81], ['normal', 71], ['dropset', 60]]);
  assert.deepEqual(kgs([set({ loadValue: 81 })], up), [['normal', 83]]);
  // Un dropset no lleva RIR, aunque se mueva como un set normal.
  const plan = Array.from({ length: 10 }, (_, i) => [set({ rir: 3 }), ...(i === 5 ? [set({ setType: 'dropset' })] : [])]);
  assert.deepEqual(applyKind(plan, w, { week: 1, onward: true, kind: { sets: [target(set({ rir: 2 }))] } })[5].map((s) => s.rir), [2, null]);
});

test('editar un tipo de semana: el RIR no pasa de 10', () => {
  const w = kindWeeks([{}]);
  const plan = generateByType(four, w, 'weight_reps', null, false).map((sets, i) => (i === 2 ? sets.map((s) => ({ ...s, rir: 3 })) : sets));
  assert.equal(applyKind(plan, w, { week: 2, onward: false, kind: { sets: plan[1].map(target).map((s) => ({ ...s, rir: 10 })) } })[2][0].rir, 10);
});

test('editar un tipo de semana: un rango que se angosta no queda al revés', () => {
  const w = kindWeeks([{}]);
  const plan = generateByType(four, w, 'weight_reps', null, false).map((sets, i) => (w[i].kind === 'load' ? sets.map((s) => ({ ...s, repsMin: i === 1 ? 5 : 4, repsMax: i === 1 ? 6 : 4 })) : sets));
  const out = applyKind(plan, w, { week: 2, onward: false, kind: { sets: plan[1].map(target).map((s) => ({ ...s, repsMin: 5, repsMax: 5 })) } });
  assert.deepEqual(reps(out).slice(1, 4), [[5, 5], [4, 4], [4, 4]]);
});

test('editar un tipo de semana: una semana sin tipo no cambia, y un peso redondeado por la unidad no cuenta', () => {
  const plan = generate(base, weeks, 'weight_reps', null);
  assert.equal(applyKind(plan, weeks, { week: 1, onward: true, kind: { sets: base.map(target) } }), plan);
  const w = kindWeeks([{}]);
  const own = generateByType(four, w, 'weight_reps', null, false);
  // 80 kg son 176,4 lb, que vuelven como 80,0137.
  assert.equal(tops(applyKind(own, w, { week: 1, onward: false, kind: { sets: own[0].map((s) => ({ ...target(s), kg: 80.0137 })) } }))[0], 80);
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

test('% promedio del 1RM: cada ejercicio cuenta una vez, sin calentamiento ni ejercicios sin 1RM', () => {
  const light = { oneRepMax: 100, sets: [set({ setType: 'warmup', loadValue: 20 }), set({ loadValue: 60 })] };
  const heavy = (sets: number) => ({ oneRepMax: 100, sets: Array.from({ length: sets }, () => set({ loadValue: 80 })) });
  assert.equal(averagePct([light, heavy(1)]), 70);
  assert.equal(averagePct([light, heavy(5)]), 70); // más sets no mueven el promedio
  assert.equal(averagePct([light, { oneRepMax: null, sets: [set()] }, { oneRepMax: 100, sets: [set({ loadValue: null })] }]), 60);
  assert.equal(averagePct([{ oneRepMax: null, sets: [set()] }]), null);
});

test('salto de 1 kg: sube exacto desde medios kilos y el % se redondea a 1 kg', () => {
  const weeks = weekRules([{ weeks: 3, progression: { ...rules, stepKg: 1, deload: false } }]);
  assert.deepEqual(tops(generate([set({ loadValue: 82.5 })], weeks, 'weight_reps', null)), [82.5, 83.5, 84.5]);
  const byPercent = weekRules([{ weeks: 2, progression: { ...rules, mode: 'percent', stepKg: 1, pctStart: 75, pctEnd: 80, deload: false } }]);
  assert.deepEqual(tops(generate([set({ loadValue: 15, repsMin: 8, repsMax: 8 })], byPercent, 'weight_reps', 21)), [16, 17]);
});

test('el rango de reps se ensancha o angosta a mano, y con onward también las siguientes', () => {
  const week = [{ setType: 'normal', repsMin: 8, repsMax: 9, loadValue: 80, rir: 1, durationSeconds: null, distanceMeters: null, customMetric: null }] as PlanSet[];
  const weeks = [1, 2].map((w) => ({ week: w, deload: false })) as Parameters<typeof applyPlanEdits>[1];
  const ranges = (plan: PlanSet[][]) => plan.map((s) => [s[0].repsMin, s[0].repsMax]);
  assert.deepEqual(ranges(applyPlanEdits([week, week], weeks, [{ week: 1, onward: false, reps: 8, repsMax: 12 }])), [[8, 12], [8, 9]]);
  assert.deepEqual(ranges(applyPlanEdits([week, week], weeks, [{ week: 1, onward: true, reps: 6, repsMax: 10 }])), [[6, 10], [6, 10]]);
});
