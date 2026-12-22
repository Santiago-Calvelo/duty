import assert from 'node:assert/strict';
import { test } from 'node:test';

import { planMesocycle } from './planner.ts';
import { formatSetReps, mondayOf, nextLoad, parseNumber, parseReps, pendingRoutines, pickActive, prescription, programContext, programToday, toProgram, weekChange } from './program.ts';

const { progression } = planMesocycle('muscle', 4)[0];
const summary = (id: string, startDate: string, weeks = 4) => ({ id, name: id, objective: null, startDate, mesocycles: [{ name: 'A', weeks, progression }, { name: 'B', weeks: 1, progression }] });
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

test('programToday: semana y día de calendario, a cualquier hora', () => {
  assert.deepEqual(programToday('2026-12-21', at(2026, 12, 21, 0)), { week: 1, day: 1 });
  assert.deepEqual(programToday('2026-12-21', at(2026, 12, 27, 23)), { week: 1, day: 7 });
  assert.deepEqual(programToday('2026-12-21', at(2026, 12, 28, 0)), { week: 2, day: 1 });
  assert.deepEqual(programToday('2026-12-28', at(2026, 12, 27)), { week: 0, day: 7 });
});

test('mondayOf: la semana empieza el lunes, también en domingo y al cambiar de año', () => {
  assert.equal(mondayOf(at(2026, 12, 27)), '2026-12-21');
  assert.equal(mondayOf(at(2026, 12, 21)), '2026-12-21');
  assert.equal(mondayOf(at(2026, 12, 30), 1), '2027-01-04');
});

test('pickActive: en curso, luego el próximo, luego el último creado', () => {
  const today = at(2026, 12, 22);
  const done = summary('done', '2026-01-05');
  const active = summary('active', '2026-12-14');
  const soon = summary('soon', '2026-12-28');
  const later = summary('later', '2027-02-01');
  assert.equal(pickActive([later, soon, active, done], today)?.id, 'active');
  assert.equal(pickActive([later, soon, done], today)?.id, 'soon');
  assert.equal(pickActive([done], today)?.id, 'done');
  assert.equal(pickActive([], today), undefined);
});

test('programContext nombra el bloque de la semana', () => {
  const date = () => 'Dec 28';
  assert.equal(programContext(summary('x', '2026-12-14'), at(2026, 12, 22), date), 'A, week 2 of 5');
  assert.equal(programContext(summary('x', '2026-11-23'), at(2026, 12, 22), date), 'B, week 5 of 5');
  assert.equal(programContext(summary('x', '2026-11-23'), at(2026, 12, 22), date, 'mesocycle'), 'B, week 1 of 1');
  assert.equal(programContext(summary('x', '2026-12-28'), at(2026, 12, 22), date), '5 weeks, starts Dec 28');
  assert.equal(programContext(summary('x', '2026-01-05'), at(2026, 12, 22), date), '5 weeks, finished');
});

test('toProgram: estados por fecha y rutinas pendientes de enviar', () => {
  const week = (n: number) => ({ week: n, mesocycle: 0, deload: false, plannedSets: 10, rir: null, muscles: [], tonnageKg: 0, sessions: [1, 2, 4].map((day) => ({ id: `${n}-${day}`, routineId: 'r', day, title: 'R', exerciseCount: 5 })) });
  const detail = {
    ...summary('x', '2026-12-14'),
    weeks: [1, 2, 3, 4, 5].map(week),
    routines: [
      { id: 'ok', title: 'ok', published: { week: 2, outdated: false } },
      { id: 'old', title: 'old', published: { week: 1, outdated: false } },
      { id: 'edited', title: 'edited', published: { week: 2, outdated: true } },
      { id: 'never', title: 'never', published: null },
    ],
  };
  const p = toProgram(detail, at(2026, 12, 22)); // martes de la semana 2
  assert.equal(p.currentWeek, 2);
  assert.deepEqual(p.weeks.map((w) => w.status), ['completed', 'in-progress', 'planned', 'planned', 'planned']);
  assert.deepEqual(p.sessions.filter((s) => s.weekIndex === 2).map((s) => [s.status, s.isToday]), [['past', false], ['planned', true], ['planned', false]]);
  assert.deepEqual(pendingRoutines(p).map((r) => r.id), ['old', 'edited', 'never']);
  assert.equal(toProgram(detail, at(2027, 6, 1)).phase, 'finished');
  assert.equal(toProgram(detail, at(2026, 12, 1)).currentWeek, 1);
});

test('formatSetReps distingue un rango de sets con reps distintas', () => {
  const s = (min: number | null, max = min) => ({ min, max });
  assert.equal(formatSetReps([s(7, 8), s(7, 8)]), '7-8');
  assert.equal(formatSetReps([s(8), s(7)]), '8/7');
  assert.equal(formatSetReps([s(15), s(12), s(12), s(10)]), '15/12/10');
  assert.equal(formatSetReps([s(null)]), '');
  assert.equal(parseReps('8/7'), undefined); // solo se muestra: al editar, un valor vale para todos
});

test('campos: coma decimal, rangos y valores inválidos', () => {
  assert.equal(parseNumber('62,5'), 62.5);
  assert.equal(parseNumber(' '), null);
  assert.equal(parseNumber('6a'), undefined);
  assert.deepEqual(parseReps('6-8'), { min: 6, max: 8 });
  assert.deepEqual(parseReps('5'), { min: 5, max: 5 });
  assert.equal(parseReps('8-6'), undefined);
  assert.equal(parseReps(''), null);
});

test('weekChange: solo lo que cambia en Hevy', () => {
  const w = (sets: number, kg: number | null, min: number | null, max = min) => ({ sets, kg, rir: null, setReps: Array(sets).fill({ min, max }) });
  const change = (now: ReturnType<typeof w>, previous: ReturnType<typeof w>) => weekChange({ ...now, previous });
  assert.deepEqual(change(w(4, 82.5, 6, 8), w(4, 80, 6, 8)), ['80 to 82.5 kg']);
  assert.deepEqual(change(w(4, 10, 14, 17), w(4, 10, 13, 16)), ['+1 rep']);
  assert.deepEqual(change(w(4, 10, 12), w(4, 10, 16)), ['−4 reps']);
  assert.deepEqual(change(w(4, 10, 6, 8), w(4, 10, 8)), ['8 to 6-8 reps']);
  assert.deepEqual(change(w(2, 10, 8), w(4, 10, 8)), ['4 to 2 sets']);
  assert.deepEqual(change({ ...w(4, 10, 8), rir: 1 } as never, w(4, 10, 8)), []); // el RIR no viaja a Hevy
  assert.deepEqual(change(w(3, null, null), w(3, null, null)), []);
  assert.deepEqual(change(w(5, 10, 14, 17), w(4, 10, 13, 16)), ['+1 rep', '4 to 5 sets']);
  assert.deepEqual(change(w(2, 90, 5), w(4, 100, 5)), ['100 to 90 kg', '4 to 2 sets']);
  assert.equal(prescription(w(1, null, 8)), '1 set, 8 reps');
});

test('nextLoad: va al múltiplo siguiente, sin bajar de cero', () => {
  assert.deepEqual([nextLoad(44, 2.5, 1), nextLoad(44, 2.5, -1), nextLoad(45, 2.5, 1), nextLoad(1, 2.5, -1), nextLoad(10, 1.25, 1)], [45, 42.5, 47.5, 0, 11.25]);
});
