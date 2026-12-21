import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatDuration, formatSignedPercent } from './format.ts';
import { niceAxisMax, nextSession, relativeChange, totalPlannedSets, weeklyVolumeChange } from './metrics.ts';
import type { Program } from './types.ts';

const program: Program = {
  id: 'p',
  name: 'P',
  mesocycleNumber: 2,
  phase: 'Accumulation',
  currentWeek: 3,
  sessionsPerWeek: 3,
  currentIntensity: { value: 78, unit: '%1RM' },
  objective: '',
  weeks: [60, 72, 84, 96, 72].map((plannedSets, i) => ({
    index: i + 1,
    status: 'planned' as const,
    plannedSets,
    actualSets: null,
  })),
  sessions: [
    { id: 'a', weekIndex: 3, day: 1, title: 'A', status: 'completed', isToday: false, exerciseCount: 6 },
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

test('formatDuration: horas con minutos a dos dígitos, solo minutos, y null sin fin', () => {
  assert.equal(formatDuration('2026-01-10T10:00:00Z', '2026-01-10T11:06:00Z'), '1h 06m');
  assert.equal(formatDuration('2026-01-10T10:00:00Z', '2026-01-10T10:45:00Z'), '45m');
  assert.equal(formatDuration('2026-01-10T10:00:00Z', null), null);
});
