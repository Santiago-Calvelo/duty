import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatClock, formatKg, formatMuscle, formatRest, formatSignedPercent, setLabels } from './format.ts';
import { niceAxisMax, nextSession, relativeChange, totalPlannedSets, weeklyLoadChange, weeklyVolumeChange } from './metrics.ts';
import type { Program } from './types.ts';

const program: Program = {
  id: 'p',
  name: 'P',
  objective: null,
  startDate: '2026-12-07',
  mesocycles: [{ name: 'Accumulation', weeks: 5 }],
  currentWeek: 3,
  phase: 'active',
  routines: [],
  weeks: [60, 72, 84, 96, 72].map((plannedSets, i) => ({
    index: i + 1,
    mesocycle: 0,
    deload: i === 4,
    rir: null,
    muscles: [],
    tonnageKg: 0,
    status: 'planned' as const,
    plannedSets,
    actualSets: null,
  })),
  sessions: [
    { id: 'a', weekIndex: 3, day: 1, title: 'A', status: 'past', isToday: false, exerciseCount: 6 },
    { id: 'b', weekIndex: 3, day: 3, title: 'C', status: 'planned', isToday: true, exerciseCount: 6 },
    { id: 'c', weekIndex: 3, day: 2, title: 'B', status: 'planned', isToday: false, exerciseCount: 6 },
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

test('weeklyLoadChange compara kilos aunque las series no cambien', () => {
  const loads = { ...program, weeks: [1000, 1050, 0].map((tonnageKg, i) => ({ ...program.weeks[i], plannedSets: 14, tonnageKg })) };
  assert.equal(weeklyLoadChange(loads, 1), null);
  assert.equal(weeklyLoadChange(loads, 2), 0.05);
  assert.equal(weeklyLoadChange(program, 2), null); // sin kilos no hay base
});

test('formatSignedPercent maneja negativos, cero y null', () => {
  assert.equal(formatSignedPercent(-0.25), '−25.0%');
  assert.equal(formatSignedPercent(0), '0.0%');
  assert.equal(formatSignedPercent(null), null);
});

test('totalPlannedSets suma las series planificadas', () => {
  assert.equal(totalPlannedSets(program), 384);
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

test('setLabels: solo los sets normales llevan número', () => {
  assert.deepEqual(setLabels(['warmup', 'warmup', 'normal', 'normal', 'dropset', 'failure']), ['W', 'W', '1', '2', 'D', 'F']);
});

test('músculos como los nombra Hevy y kilos con miles', () => {
  assert.deepEqual(['chest', 'upper_back'].map(formatMuscle), ['Chest', 'Upper back']);
  assert.deepEqual([0, 980, 12340, 1234567].map(formatKg), ['0 kg', '980 kg', '12,340 kg', '1,234,567 kg']);
});
