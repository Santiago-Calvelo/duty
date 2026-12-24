import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatClock, formatKg, formatMuscle, formatRest, formatSignedPercent, setLabels } from './format.ts';
import { fromServer, setWeightUnit, toServer } from './units.ts';
import { niceAxisMax, nextSession, relativeChange, weeklyVolumeChange } from './metrics.ts';
import type { Program } from './types.ts';

const program: Program = {
  id: 'p',
  name: 'P',
  objective: null,
  startDate: '2026-12-07',
  mesocycles: [],
  currentWeek: 3,
  phase: 'active',
  routines: [],
  weeks: [60, 72, 84, 96, 72].map((plannedSets, i) => ({
    index: i + 1,
    mesocycle: 0,
    deload: i === 4,
    kind: null,
    rirAvg: null,
    rir: null,
    muscles: [],
    tonnageKg: 0,
    pctAvg: null,
    status: 'planned' as const,
    plannedSets,
    actualSets: null,
  })),
  sessions: [
    { id: 'a', weekIndex: 3, routineId: 'r', day: 1, title: 'A', status: 'past', isToday: false, exerciseCount: 6 },
    { id: 'b', weekIndex: 3, routineId: 'r', day: 3, title: 'C', status: 'planned', isToday: true, exerciseCount: 6 },
    { id: 'c', weekIndex: 3, routineId: 'r', day: 2, title: 'B', status: 'planned', isToday: false, exerciseCount: 6 },
  ],
};

test('el cambio de la semana 3 vs 2 es +16.7% (no el +12 % decorativo del mockup)', () => {
  const change = weeklyVolumeChange(program, 3);
  assert.ok(change !== null);
  assert.equal(formatSignedPercent(change), '+16.7%');
});

test('relativeChange devuelve null con base cero o ausente', () => {
  assert.equal(relativeChange(10, 0), null);
  assert.equal(relativeChange(10, null), null);
  assert.equal(relativeChange(10, undefined), null);
});

test('la semana 1 no tiene variación (sin semana previa)', () => {
  assert.equal(weeklyVolumeChange(program, 1), null);
});

test('formatSignedPercent maneja negativos, cero y null', () => {
  assert.equal(formatSignedPercent(-0.25), '−25.0%');
  assert.equal(formatSignedPercent(0), '0.0%');
  assert.equal(formatSignedPercent(null), null);
});

test('nextSession prioriza la sesión de hoy', () => {
  assert.equal(nextSession(program)?.id, 'b');
});

test('niceAxisMax parte de cero y redondea hacia arriba', () => {
  assert.equal(niceAxisMax([60, 72, 84, 96, 72]), 100);
  assert.equal(niceAxisMax([]), 25);
});

test('formatRest: minutos con segundos y solo segundos', () => {
  assert.equal(formatRest(120), '2min 0s');
  assert.equal(formatRest(90), '1min 30s');
  assert.equal(formatRest(45), '45s');
});

test('formatClock: minutos y horas', () => {
  assert.equal(formatClock(90), '1:30');
  assert.equal(formatClock(3605), '1:00:05');
});

test('unidades: los pesos se convierten al entrar y al salir, y lo demás no', () => {
  const week = { weeks: [{ week: 3, sets: 4, kg: 83.91, previous: { kg: null } }], stepKg: 2.27, tonnageKg: 1000, pctAvg: 80 };
  assert.equal(fromServer(week), week); // en kilos no se toca nada
  setWeightUnit('lbs');
  assert.deepEqual(fromServer(week), { weeks: [{ week: 3, sets: 4, kg: 185, previous: { kg: null } }], stepKg: 5, tonnageKg: 2204.6, pctAvg: 80 });
  assert.equal(formatKg(2204.6), '2,205 lbs');
  // Cualquier peso escrito, de media en media libra, vuelve igual.
  for (let lbs = 0; lbs <= 1000; lbs += 0.5) assert.equal(fromServer(toServer({ kg: lbs })).kg, lbs);
  setWeightUnit(undefined);
  assert.equal(formatKg(980), '980 kg');
});

test('setLabels: solo los sets normales llevan número', () => {
  assert.deepEqual(setLabels(['warmup', 'warmup', 'normal', 'normal', 'dropset', 'failure']), ['W', 'W', '1', '2', 'D', 'F']);
});

test('músculos como los nombra Hevy y kilos con miles', () => {
  assert.deepEqual(['chest', 'upper_back'].map(formatMuscle), ['Chest', 'Upper back']);
  assert.deepEqual([0, 980, 12340, 1234567].map(formatKg), ['0 kg', '980 kg', '12,340 kg', '1,234,567 kg']);
});
