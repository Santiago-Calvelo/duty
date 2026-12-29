import type { Analysis, ExerciseProgress } from '@/api/programs';
import { formatKg } from '@/domain/format';
import { formatReps } from '@/domain/program';
import type { ChartWeek } from '@/domain/progress';
import { weightUnit } from '@/domain/units';

export type Pt = { x: number; y: number };

/** Curva cúbica monótona por los puntos (Fritsch–Carlson): sin sobreoscilaciones entre datos. */
export function smoothPath(p: Pt[]): string {
  const n = p.length;
  const f = (v: number) => v.toFixed(1);
  if (n === 0) return '';
  if (n === 1) return `M${f(p[0].x)} ${f(p[0].y)}`;
  const dx = p.slice(1).map((q, i) => q.x - p[i].x);
  const m = p.slice(1).map((q, i) => (q.y - p[i].y) / dx[i]);
  const t = p.map((_, i) => (i === 0 ? m[0] : i === n - 1 ? m[n - 2] : m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2));
  m.forEach((mi, i) => {
    if (mi === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      return;
    }
    const a = t[i] / mi;
    const b = t[i + 1] / mi;
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      t[i] = k * a * mi;
      t[i + 1] = k * b * mi;
    }
  });
  let d = `M${f(p[0].x)} ${f(p[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${f(p[i].x + h)} ${f(p[i].y + t[i] * h)} ${f(p[i + 1].x - h)} ${f(p[i + 1].y - t[i + 1] * h)} ${f(p[i + 1].x)} ${f(p[i + 1].y)}`;
  }
  return d;
}

export const axisLabel = (n: number) => (n >= 1000 ? `${n / 1000}k` : String(n));

const KIND_LABEL = { normal: 'Normal', load: 'Load', deload: 'Deload' } as const;
export const weekKind = (w: Pick<ChartWeek, 'kind' | 'deload'>) => (w.kind ? KIND_LABEL[w.kind] : w.deload ? 'Deload' : null);

export const count = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
/** `+4%`, `−3%` o `same`. */
export const signedPct = (pct: number) => (pct === 0 ? 'same' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`);

const STATUS = { completed: 'Finished', 'in-progress': 'In progress', planned: 'Planned' } as const;

function weekStatus(w: ChartWeek, { firstWeek, syncedWeek }: Analysis): string {
  if (w.doneSets != null || w.status === 'planned') return STATUS[w.status];
  if (w.index < firstWeek) return 'Before you started';
  return w.index > syncedWeek ? 'Not synced yet' : STATUS[w.status];
}

const doneOf = (w: ChartWeek, kg: boolean) => (kg ? w.doneKg : w.doneSets);

function amount(w: ChartWeek, kg: boolean): string {
  const done = doneOf(w, kg);
  const planned = kg ? formatKg(w.plannedKg) : count(w.plannedSets, 'set');
  if (done == null) return `${planned} planned`;
  return `${Math.round(done).toLocaleString('en-US')} of ${planned}`;
}

/** `81 kg × 7`, o solo las reps si no lleva peso; `null` si no tiene ninguna de las dos (por tiempo). */
function topSet(kg: number | null, reps: string, unit = ` ${weightUnit()}`): string | null {
  if (kg == null) return reps ? `${reps} reps` : null;
  return `${kg}${unit}${reps ? ` × ${reps}` : ''}`;
}

/** Con un ejercicio, su set más pesado; con varios, la intensidad planificada. */
function detail(w: ChartWeek, exercise: ExerciseProgress | undefined): string | null {
  if (!exercise) {
    const parts = [w.pct == null ? null : `${Math.round(w.pct)}% of 1RM`, w.rir == null ? null : `RIR ${w.rir}`].filter(Boolean);
    return parts.length ? `${parts.join(' and ')} planned` : null;
  }
  const { planned, done } = exercise.weeks[w.index - 1];
  const best = done?.reps == null ? null : topSet(done.kg, String(done.reps));
  const target = planned && topSet(planned.kg, formatReps(planned.repsMin, planned.repsMax), best ? '' : undefined);
  const max = w.max == null ? null : `Est. 1RM ${w.max} ${weightUnit()}`;
  return [best ? [best, target && `planned ${target}`].filter(Boolean).join(', ') : target && `Planned ${target}`, max].filter(Boolean).join('. ') || null;
}

export interface Readout {
  title: string;
  status: string;
  amount: string;
  detail: string | null;
}

/** Lectura de la semana seleccionada. */
export function buildReadout(w: ChartWeek, analysis: Analysis, kg: boolean, exercise?: ExerciseProgress): Readout {
  return { title: [`Week ${w.index}`, weekKind(w)?.toLowerCase()].filter(Boolean).join(', '), status: weekStatus(w, analysis), amount: amount(w, kg), detail: detail(w, exercise) };
}

/** Texto accesible por columna: los mismos datos que la lectura y los récords. */
export const weekA11yLabel = (r: Readout, records: number) => [r.title, r.status, r.amount, r.detail, records ? count(records, 'record') : null].filter(Boolean).join('. ');
