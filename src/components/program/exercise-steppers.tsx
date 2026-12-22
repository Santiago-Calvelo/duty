import type { WeekSummary } from '@/api/programs';
import { Stepper } from '@/components/ui/stepper';
import { formatSetReps, nextLoad } from '@/domain/program';

/** Lo que se ajusta de un ejercicio en una semana. `reps`: diferencia con las de partida, para no perder rangos ni pirámides. */
export interface Adjustment {
  kg: number | null;
  reps: number;
  sets: number;
  rir: number | null;
}
export const adjustmentOf = (e: WeekSummary): Adjustment => ({ kg: e.kg, reps: 0, sets: e.sets, rir: e.rir });
/** Las reps más bajas de la semana; `null` si el ejercicio no lleva reps. */
export function lowestReps(e: WeekSummary): number | null {
  const all = e.setReps.flatMap((r) => r.min ?? r.max ?? []);
  return all.length ? Math.min(...all) : null;
}

export interface ExerciseSteppersProps {
  exercise: WeekSummary;
  value: Adjustment;
  onChange: (value: Adjustment) => void;
  stepKg: number;
  withRir?: boolean;
}

/** Peso, reps, sets y RIR de un ejercicio, con botones. Solo aparece lo que el ejercicio usa. */
export function ExerciseSteppers({ exercise, value, onChange, stepKg, withRir = false }: ExerciseSteppersProps) {
  const { kg, reps, sets, rir } = value;
  const lowest = lowestReps(exercise);
  const set = (change: Partial<Adjustment>) => () => onChange({ ...value, ...change });
  const moved = (n: number | null) => (n == null ? null : n + reps);
  return (
    <>
      {kg != null ? <Stepper label="Weight" value={`${kg} kg`} onDecrease={kg > 0 ? set({ kg: nextLoad(kg, stepKg, -1) }) : undefined} onIncrease={kg < 1000 ? set({ kg: nextLoad(kg, stepKg, 1) }) : undefined} /> : null}
      {lowest != null ? (
        <Stepper label="Reps" value={formatSetReps(exercise.setReps.map((r) => ({ min: moved(r.min), max: moved(r.max) })))} onDecrease={lowest + reps > 1 ? set({ reps: reps - 1 }) : undefined} onIncrease={set({ reps: reps + 1 })} />
      ) : null}
      <Stepper label="Sets" value={String(sets)} onDecrease={sets > 1 ? set({ sets: sets - 1 }) : undefined} onIncrease={sets < 20 ? set({ sets: sets + 1 }) : undefined} />
      {withRir && rir != null ? <Stepper label="RIR" hint="Reps left before failure" value={String(rir)} onDecrease={rir > 0 ? set({ rir: rir - 1 }) : undefined} onIncrease={rir < 10 ? set({ rir: rir + 1 }) : undefined} /> : null}
    </>
  );
}
