import type { Program } from '@/domain/types';

/**
 * DATOS DE EJEMPLO (mock local). No provienen de Hevy ni de ningún backend.
 *
 * Fixture ilustrativo de la skill duty-design: Hipertrofia Q1, mesociclo 02,
 * semana 3/5, 3 sesiones/semana, series planificadas [60, 72, 84, 96, 72],
 * intensidad planificada 78 % 1RM. Dos sesiones completadas y una planificada hoy.
 * `actualSets` es null en todas las semanas: no hay datos de ejecución.
 */
export const mockProgram: Program = {
  id: 'hipertrofia-q1',
  name: 'Hipertrofia Q1',
  mesocycleNumber: 2,
  phase: 'Acumulación',
  currentWeek: 3,
  sessionsPerWeek: 3,
  currentIntensity: { value: 78, unit: '%1RM' },
  objective: 'Aumentar el volumen de entrenamiento manteniendo una intensidad moderada-alta.',
  weeks: [
    { index: 1, status: 'completed', plannedSets: 60, actualSets: null },
    { index: 2, status: 'completed', plannedSets: 72, actualSets: null },
    { index: 3, status: 'in-progress', plannedSets: 84, actualSets: null },
    { index: 4, status: 'planned', plannedSets: 96, actualSets: null },
    { index: 5, status: 'planned', plannedSets: 72, actualSets: null },
  ],
  sessions: [
    { id: 's3-d1', weekIndex: 3, day: 1, title: 'Upper Body', status: 'completed', isToday: false, exerciseCount: 6 },
    { id: 's3-d2', weekIndex: 3, day: 2, title: 'Lower Body', status: 'completed', isToday: false, exerciseCount: 6 },
    { id: 's3-d3', weekIndex: 3, day: 3, title: 'Upper Body', status: 'planned', isToday: true, exerciseCount: 6 },
  ],
};

export const mockPrograms: Program[] = [mockProgram];

export function getProgramById(id: string | undefined): Program | undefined {
  return mockPrograms.find((p) => p.id === id);
}
