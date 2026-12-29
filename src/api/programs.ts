import { api, send } from './client';
import type { RoutineDetail } from './hevy';

export interface ProgramSummary {
  id: string;
  name: string;
  objective: string | null;
  startDate: string;
  mesocycles: { name: string; weeks: number; progression: Progression }[];
}

export interface ProgramListItem extends ProgramSummary {
  /** Tiene una semana enviada: sus rutinas en Hevy no son las originales. */
  inHevy: boolean;
}

export interface ProgramDetail extends ProgramSummary {
  weeks: {
    week: number;
    mesocycle: number;
    deload: boolean;
    kind: WeekKind | null;
    rirAvg: number | null;
    plannedSets: number;
    rir: { min: number; max: number } | null;
    muscles: { muscle: string; sets: number }[];
    tonnageKg: number;
    /** % promedio del 1RM; `null` si ningún ejercicio tiene 1RM. */
    pctAvg: number | null;
    sessions: { id: string; routineId: string; day: number; title: string; exerciseCount: number }[];
  }[];
  routines: { id: string; title: string; published: { week: number; outdated: boolean } | null }[];
}

/** `hold`: el peso no sube. */
export type ProgressionMode = 'weight' | 'reps' | 'percent' | 'hold';

export interface Progression {
  mode: ProgressionMode;
  stepKg: number;
  stepReps: number;
  stepWeeks: number;
  pctStart: number;
  pctEnd: number;
  /** Modo `percent`: los accesorios progresan por reps. */
  mainOnly: boolean;
  /** Sets de la primera y la última semana de carga, en % de los de la rutina. */
  setsStartPct: number;
  setsEndPct: number;
  rirStart: number;
  rirEnd: number;
  deload: boolean;
  deloadLoadPct: number;
  deloadSetsPct: number;
  /** Los tipos de semana. Los programas anteriores no lo tienen. */
  cycle?: Cycle;
}

export type WeekKind = 'normal' | 'load' | 'deload';

/** Un tipo de semana. `sets`: de más o de menos que en la rutina. `pct`: % del 1RM, en modo `percent`. */
export interface WeekType {
  weeks: number;
  sets: number;
  rir: number;
  pct: number;
  /** Reps que cambian respecto a las de la rutina. En las de carga del modo `reps`, cada semana suma las suyas. */
  reps?: number;
}

/** Cuántas semanas hay de cada tipo, en este orden, y cómo es cada una. `pctStep`: lo que suma cada semana de carga después de la primera. */
export interface Cycle {
  normal: WeekType;
  load: WeekType & { pctStep: number };
  deload: WeekType;
  /** Complementarios en las semanas de carga: siguen como en una normal o solo suman reps. */
  accessories?: 'same' | 'reps';
}

/** Cómo funciona un mesociclo nuevo. */
export interface CycleProgression extends Pick<Progression, 'stepKg' | 'stepReps' | 'stepWeeks' | 'mainOnly' | 'deloadLoadPct'> {
  mode: 'reps' | 'weight' | 'percent';
  cycle: Cycle;
}

export interface NewMesocycle {
  name: string;
  weeks: number;
  progression: CycleProgression;
}

/** Un set de una semana, con todo lo que se le pide. */
export interface SetTarget {
  setType: string;
  kg: number | null;
  repsMin: number | null;
  repsMax: number | null;
  rir: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  customMetric: number | null;
}

/** Qué sube de una semana de carga a la otra. */
export type ClimbUnit = 'kg' | 'reps' | 'pct';

/** Los sets de un tipo de semana en un mesociclo. `step`: lo que suma cada semana después de la primera; sin él, conservan su diferencia. */
export interface KindSets {
  sets: SetTarget[];
  step?: Partial<Record<ClimbUnit, number>>;
}

/** Un cambio a mano sobre la propuesta, con el valor final de esa semana. `reps`: las mínimas; el rango conserva su ancho. */
export interface PlanEdit {
  routineId: string;
  position: number;
  week: number;
  /** Las semanas siguientes se mueven la misma diferencia. */
  onward: boolean;
  kg?: number;
  reps?: number;
  /** Reps máximas; sin ella, el rango conserva su ancho. */
  repsMax?: number;
  sets?: number;
  rir?: number;
  /** Vuelve a la propuesta de DUTY. */
  reset?: boolean;
  /** Todos los sets de este tipo de semana, con `week` como la primera. */
  kind?: KindSets;
}

/** Un cambio de todos los sets de un tipo de semana en un programa creado. */
export interface KindEdit {
  /** La primera de ese tipo que se cambia. */
  week: number;
  /** También los mesociclos que siguen. */
  onward: boolean;
  kind: KindSets;
}

export interface NewProgram {
  name: string;
  objective: string;
  startDate: string;
  mesocycles: NewMesocycle[];
  /** `accessories`: posiciones de los complementarios; sin él, los que propone DUTY. */
  routines: { routineId: string; days: number[]; accessories?: number[] }[];
  edits: PlanEdit[];
}

/** Una sesión planificada tiene la forma de una rutina de Hevy, para mostrarla igual. */
export interface SessionDetail extends RoutineDetail {
  routineId: string;
  week: number;
  day: number;
}

export interface ExerciseWeek {
  week: number;
  mesocycle: string;
  /** El mesociclo, desde 0. */
  block: number;
  /** `null` en los programas anteriores a los tipos de semana. */
  kind: WeekKind | null;
  targets: SetTarget[];
  climb: ClimbUnit | null;
  deload: boolean;
  mode: ProgressionMode;
  /** El peso sube esta semana. */
  raise: boolean;
  sets: number;
  kg: number | null;
  repsMin: number | null;
  repsMax: number | null;
  /** Reps de cada set de trabajo. */
  setReps: { min: number | null; max: number | null }[];
  rir: number | null;
}

export interface ExercisePlan {
  title: string;
  routine: string;
  /** Tipo de ejercicio de Hevy (`weight_reps`, `duration`…). */
  type: string | null;
  startDate: string;
  /** `estimated`: calculado desde la rutina; el usuario no escribió el suyo. `null`: no aplica a este ejercicio. */
  oneRepMax: { kg: number; estimated: boolean } | null;
  weeks: ExerciseWeek[];
}

export type WeekEdit = { week: number } & Partial<Pick<ExerciseWeek, 'sets' | 'kg' | 'repsMin' | 'repsMax' | 'rir'>>;

export type WeekSummary = Pick<ExerciseWeek, 'sets' | 'kg' | 'setReps' | 'rir'>;

/** Un ejercicio en una semana, con lo que tenía en la anterior (en la primera, lo que tenía la rutina). */
export interface WeekExercise extends WeekSummary {
  routineId: string;
  position: number;
  title: string;
  routine: string;
  days: number[];
  previous: WeekSummary;
}

/** El plan entero antes de crearlo. `mesocycle` empieza en 0. */
export interface ProgramPreview {
  weeks: { week: number; mesocycle: number; deload: boolean; kind: WeekKind; plannedSets: number }[];
  /** `routine`: lo que tiene la rutina. `planned`: lo que propuso DUTY, si el usuario cambió algo del ejercicio. */
  exercises: { routineId: string; position: number; title: string; type: string | null; accessory: boolean; routine: WeekSummary; weeks: WeekSummary[]; planned: WeekSummary[] | null; oneRepMaxKg: number | null; targets: SetTarget[][]; plannedTargets: SetTarget[][] | null; climbs: (ClimbUnit | null)[] }[];
}

/** `stepKg`: salto de peso mínimo de la semana. */
export interface WeekReview {
  week: number;
  stepKg: number;
  exercises: WeekExercise[];
}

/** Diferencias que se suman a una semana y, con `onward`, a las siguientes. */
export interface WeekShift {
  week: number;
  onward: boolean;
  kg: number;
  reps: number;
  /** Cuánto más se mueven las máximas: ensancha o angosta el rango. */
  repsTop?: number;
  sets: number;
}

export interface PublishResult {
  routineId: string;
  title: string;
  status: 'synced' | 'conflict' | 'not_found' | 'rate_limited' | 'error';
}

const program = (id: string) => `/programs/${encodeURIComponent(id)}`;
const exercise = (id: string, routineId: string, position: number) => `${program(id)}/routines/${encodeURIComponent(routineId)}/exercises/${position}`;

// shortcut: se piden los 50 más recientes (el máximo por página); paginar la pantalla si alguien llega a tener más.
export const getPrograms = () => api<{ programs: ProgramListItem[] }>('/programs?pageSize=50').then((r) => r.programs);
export const getProgram = (id: string) => api<ProgramDetail>(program(id));
export const getWeekReview = (id: string, week: number) => api<WeekReview>(`${program(id)}/weeks/${week}`);
/** Calcula el plan sin crear nada. */
export const previewProgram = (body: NewProgram) => send<ProgramPreview>('POST', '/programs/preview', body);
export const createProgram = (body: NewProgram) => send<{ id: string }>('POST', '/programs', body);
export const deleteProgram = (id: string) => api<unknown>(program(id), { method: 'DELETE' });
/** Un ejercicio en una semana. `kg` y reps son los del set más pesado; `tonnageKg`, peso × reps donde el peso es toda la carga. */
export interface ProgressWeek {
  planned: { sets: number; kg: number | null; repsMin: number | null; repsMax: number | null; rir: number | null; pct: number | null; tonnageKg: number } | null;
  /** `maxKg`: 1RM estimado. */
  done: { sets: number; kg: number | null; reps: number | null; maxKg: number | null; tonnageKg: number } | null;
  record: { kg: number | null; reps: number } | null;
}
export interface ExerciseProgress {
  exerciseId: string;
  title: string;
  main: boolean;
  /** Una entrada por semana del programa. */
  weeks: ProgressWeek[];
}
/** Plan y real del programa. Las listas llevan una entrada por semana. */
export interface Analysis {
  /** Semana en que se creó el programa: las anteriores no se entrenaron con él. */
  firstWeek: number;
  /** Semana de la última lectura de Hevy; menor que 1 si no hubo durante el programa. */
  syncedWeek: number;
  plannedWorkouts: number[];
  weekWorkouts: number[];
  /** Sets de ejercicios que no están en el plan. */
  weekExtraSets: number[];
  exercises: ExerciseProgress[];
}
export const getAnalysis = (id: string) => api<Analysis>(`${program(id)}/analysis?utcOffset=${new Date().getTimezoneOffset()}`);
export const getSession = (id: string, sessionId: string) => api<SessionDetail>(`${program(id)}/sessions/${encodeURIComponent(sessionId)}`);
export const getExercise = (id: string, routineId: string, position: number) => api<ExercisePlan>(exercise(id, routineId, position));
/** Cómo quedaría el ejercicio con unos cambios por tipo de semana, sin guardarlos. */
export const tryKinds = (id: string, routineId: string, position: number, kinds: KindEdit[]) => send<ExercisePlan>('PUT', exercise(id, routineId, position), { kinds, dryRun: true });
export const editExercise = (id: string, routineId: string, position: number, body: { weeks: WeekEdit[] } | { fromWeek: number; stepKg: number } | { fromWeek: number; oneRepMaxKg: number } | { shift: WeekShift } | { kinds: KindEdit[] }) =>
  send<unknown>('PUT', exercise(id, routineId, position), body);
/** Lleva una semana a Hevy (0 = las rutinas originales). `overwrite`: rutinas que se reemplazan aunque hayan cambiado allí. */
export const publishWeek = (id: string, week: number, overwrite: string[] = []) =>
  send<{ results: PublishResult[] }>('POST', `${program(id)}/publish`, { week, overwrite }).then((r) => r.results);

/** Deja las rutinas de Hevy como al crear el plan. Devuelve qué falló, o `null` si volvieron todas. */
export async function restoreRoutines(id: string): Promise<string | null> {
  try {
    const { routines } = await getProgram(id);
    const results = await publishWeek(id, 0, routines.map((r) => r.id));
    const unsent = results.filter((r) => r.status !== 'synced').map((r) => r.title);
    return unsent.length ? `Could not restore: ${unsent.join(', ')}. Try again in 5 minutes.` : null;
  } catch {
    return 'Could not reach the server. Try again.';
  }
}
