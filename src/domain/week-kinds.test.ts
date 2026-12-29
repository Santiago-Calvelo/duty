import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SetTarget } from '@/api/programs';

import type { DraftEdit } from './planner.ts';
import { addSet, climbStep, fieldText, kindOnward, kindWarning, pendingKind, placeOf, putKind, removeSet, setFields, setKindOnward, withField, type KindWeek } from './week-kinds.ts';

const set = (p: Partial<SetTarget> = {}): SetTarget => ({ setType: 'normal', kg: 80, repsMin: 8, repsMax: 8, rir: 2, durationSeconds: null, distanceMeters: null, customMetric: null, ...p });
const warmup = set({ setType: 'warmup', kg: 40, rir: null });
const week = (n: number, kind: KindWeek['kind'], ...targets: SetTarget[]): KindWeek => ({ week: n, block: 0, kind, targets, climb: 'kg' });

test('cada tipo de ejercicio muestra lo que usa, y solo se aplica lo que vale', () => {
  assert.deepEqual(setFields('weight_reps'), ['kg', 'reps', 'rir']);
  assert.deepEqual(setFields('reps_only'), ['reps', 'rir']);
  assert.deepEqual(setFields('duration'), ['time']);
  assert.deepEqual(setFields('short_distance_weight'), ['kg', 'meters']);
  assert.deepEqual([setFields('otro'), setFields(null)], [[], []]);
  assert.equal(withField(set(), 'kg', '82,5')?.kg, 82.5);
  assert.equal(withField(set(), 'kg', '82.')?.kg, undefined);
  assert.deepEqual([withField(set(), 'reps', '6-8')?.repsMin, withField(set(), 'reps', ''), withField(set(), 'reps', '0')], [6, undefined, undefined]);
  assert.equal(withField(set(), 'rir', '11'), undefined);
  assert.deepEqual([withField(set(), 'meters', '12')?.distanceMeters, withField(set(), 'meters', '12.5')], [12, undefined]);
  const plank = withField(set(), 'time', '1:30')!;
  assert.deepEqual([plank.durationSeconds, fieldText(plank, 'time'), withField(set(), 'time', '45')?.durationSeconds], [90, '1:30', 45]);
});

test('sumar y quitar sets no toca el calentamiento', () => {
  assert.deepEqual(addSet([warmup, set({ kg: 70 })]).map((s) => s.kg), [40, 70, 70]);
  assert.deepEqual(removeSet([warmup, set(), set({ kg: 70 })]).map((s) => s.kg), [40, 80]);
});

test('lo que sube cada semana de carga', () => {
  const loads = (...kg: number[]) => kg.map((n, i) => week(i + 2, 'load', warmup, set({ kg: n })));
  assert.equal(climbStep(loads(80, 82.5, 85), 'kg', null, false), 2.5);
  assert.equal(climbStep(loads(80, 81.25, 82.5), 'kg', null, false), 1.25);
  assert.equal(climbStep(loads(80, 80, 82.5), 'kg', null, false), null);
  assert.equal(climbStep(loads(20, 15, 10), 'kg', null, true), 5);
  assert.equal(climbStep(loads(80, 82, 85), 'pct', 100, false), 2.5);
  assert.equal(climbStep(loads(80, 80), 'reps', null, false), 0);
  // Por peso, mientras el salto no es realista suben las reps: no es lo mismo todas las semanas.
  const byReps = (...kg: number[]) => kg.map((n, i) => week(i + 2, 'load', set({ kg: n, repsMin: 9 + i, repsMax: 9 + i })));
  assert.deepEqual([climbStep(byReps(12, 12, 12), 'kg', null, false), climbStep(byReps(12, 13, 14), 'kg', null, false), climbStep(loads(12, 12), 'kg', null, false)], [null, 1, 0]);
  assert.equal(climbStep(byReps(20, 20, 20), 'reps', null, true), 1); // en asistidos solo se invierte el peso
});

test('los cambios seguidos del mismo tipo se juntan sin perder el salto', () => {
  const edit = (kind: 'load' | 'deload', kg: number, step?: number) => ({ routineId: 'a', position: 0, place: { block: 0, kind, nth: 0 }, onward: false, kind: { sets: [set({ kg })], ...(step != null && { step: { kg: step } }) } }) satisfies DraftEdit;
  const one = putKind(putKind([], edit('load', 90, 5)), edit('load', 95));
  assert.deepEqual(one, [edit('load', 95, 5)]);
  assert.equal(pendingKind(one, one[0], one[0].place)?.sets[0].kg, 95);
  // Otro tipo de semana en el medio no lo separa: no comparten semanas.
  const three = putKind(putKind(one, edit('deload', 60)), edit('load', 100));
  assert.deepEqual(three, [edit('load', 100, 5), edit('deload', 60)]);
  // El mismo tipo en otro mesociclo sí, porque el primero puede llegar hasta ahí: va al final.
  const next = { ...edit('load', 70), place: { block: 1, kind: 'load' as const, nth: 0 } };
  assert.deepEqual(putKind([...one, next], edit('load', 100)).map((e) => e.kind!.sets[0].kg), [95, 70, 100]);
  assert.equal(putKind(one, { ...edit('load', 50), position: 1 }).length, 2);
  assert.deepEqual([kindOnward([], one[0], 0), kindOnward(setKindOnward(three, one[0], 0, true), one[0], 0)], [undefined, true]);
});

test('el arreglo del aviso conserva lo que se está escribiendo y va a su semana', () => {
  const weeks = [week(1, 'normal', set({ kg: 100 })), week(2, 'load', set({ kg: 81 })), week(3, 'load', set({ kg: 82 })), week(4, 'deload', set({ kg: 70 }))];
  const own = { routineId: 'a', position: 0 };
  const edits: DraftEdit[] = [{ ...own, place: placeOf(weeks, weeks[1]), onward: false, kind: { sets: [set({ kg: 81, repsMin: 5, repsMax: 5 })] } }];
  const written = weeks.map((w) => ({ ...w, targets: pendingKind(edits, own, placeOf(weeks, w))?.sets ?? w.targets }));
  const { fix } = kindWarning(written, weeks, 1, 1, false)!;
  const after = putKind(edits, { ...own, place: placeOf(weeks, fix.week), onward: false, kind: { sets: fix.sets } });
  assert.deepEqual(after, [{ ...own, place: { block: 0, kind: 'load', nth: 0 }, onward: false, kind: { sets: [set({ kg: 101, repsMin: 5, repsMax: 5 })] } }]);
  assert.equal(placeOf(weeks, { ...weeks[2] }).nth, 1);
  const help = kindWarning([week(1, 'normal', set({ kg: 20.1 })), week(2, 'load', set({ kg: 25 }))], weeks, 1, 5, true)!;
  assert.equal(help.fix.label, 'Start Load at 15.1 kg');
});

test('avisa si las semanas quedan al revés, con el arreglo', () => {
  const plan = (normal: number, load: number, deload: number) => [week(1, 'normal', warmup, set({ kg: normal })), week(2, 'load', warmup, set({ kg: load }), set({ kg: load - 10 })), week(3, 'deload', set({ kg: deload }))];
  const planned = plan(80, 82.5, 72.5);
  assert.equal(kindWarning(planned, planned, 1, 2.5, false), null);
  const easy = kindWarning(plan(90, 82.5, 72.5), planned, 1, 2.5, false)!;
  assert.deepEqual([easy.fix.week.week, easy.fix.sets.map((s) => s.kg)], [2, [40, 92.5, 82.5]]);
  assert.equal(kindWarning(plan(90, 82.5, 72.5), planned, 3, 2.5, false), null); // la de carga ya pasó
  assert.equal(kindWarning(plan(80, 82.5, 85), planned, 1, 2.5, false)?.fix.sets[0].kg, 72.5);
  const one = plan(80, 82.5, 72.5);
  one[2] = week(3, 'deload', set({ kg: 120 }), set({ kg: 72.5 }));
  assert.deepEqual(kindWarning(one, plan(80, 82.5, 72.5), 1, 2.5, false)?.fix.sets.map((s) => s.kg), [72.5, 72.5]);
  assert.equal(kindWarning(plan(20, 15, 25), planned, 1, 2.5, true), null);
  // Con el programa en curso manda la normal que todavía se puede cambiar; si ya pasaron todas, la última.
  const running = (past: number, normal: number, load: number) => [week(1, 'normal', set({ kg: past })), week(2, 'normal', set({ kg: normal })), week(3, 'load', set({ kg: load }))];
  const label = (weeks: KindWeek[], from: number) => kindWarning(weeks, weeks, from, 1, false)?.fix.label;
  assert.deepEqual([label(running(80, 100, 81), 2), label(running(80, 60, 62), 2), label(running(80, 100, 81), 3)], ['Start Load at 101 kg', undefined, 'Start Load at 101 kg']);
});
