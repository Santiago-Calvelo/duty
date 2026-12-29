import type { WeekSummary } from '@/api/programs';
import { Stepper } from '@/components/ui/stepper';
import { formatSetReps, lowestReps, moveReps, nextLoad, sharedRange } from '@/domain/program';
import { weightUnit } from '@/domain/units';

/** Lo que se ajusta de un ejercicio en una semana. `reps`: diferencia con las de partida, para no perder rangos ni pirámides; `top`: lo que además se mueve la máxima. */
export interface Adjustment {
  kg: number | null;
  reps: number;
  top: number;
  sets: number;
  rir: number | null;
}
export const adjustmentOf = (e: WeekSummary): Adjustment => ({ kg: e.kg, reps: 0, top: 0, sets: e.sets, rir: e.rir });

export interface ExerciseSteppersProps {
  exercise: WeekSummary;
  value: Adjustment;
  onChange: (value: Adjustment) => void;
  stepKg: number;
  withRir?: boolean;
}

/** Peso, reps, sets y RIR de un ejercicio, con botones. Solo aparece lo que el ejercicio usa. */
export function ExerciseSteppers({ exercise, value, onChange, stepKg, withRir = false }: ExerciseSteppersProps) {
  const { kg, reps, top, sets, rir } = value;
  const lowest = lowestReps(exercise);
  const set = (change: Partial<Adjustment>) => () => onChange({ ...value, ...change });
  // Con el mismo rango en todos los sets, mínima y máxima se mueven por separado; una arrastra a la otra si la cruza.
  const range = sharedRange(exercise.setReps);
  const [low, high] = range ? [range.min + reps, range.max + reps + top] : [0, 0];
  const setRange = (min: number, max: number) => set({ reps: min - range!.min, top: max - range!.max - (min - range!.min) });
  return (
    <>
      {kg != null ? <Stepper label="Weight" value={`${kg} ${weightUnit()}`} type={{ value: kg, min: 0, max: 1000, decimal: true, onType: (n) => set({ kg: n })() }} onDecrease={kg > 0 ? set({ kg: nextLoad(kg, stepKg, -1) }) : undefined} onIncrease={kg < 1000 ? set({ kg: nextLoad(kg, stepKg, 1) }) : undefined} /> : null}
      {range ? (
        <>
          <Stepper label="Min reps" value={String(low)} type={{ value: low, min: 1, max: 500, onType: (n) => setRange(n, Math.max(high, n))() }} onDecrease={low > 1 ? setRange(low - 1, high) : undefined} onIncrease={low < 500 ? setRange(low + 1, Math.max(high, low + 1)) : undefined} />
          <Stepper label="Max reps" value={String(high)} type={{ value: high, min: low, max: 500, onType: (n) => setRange(low, n)() }} onDecrease={high > low ? setRange(low, high - 1) : undefined} onIncrease={high < 500 ? setRange(low, high + 1) : undefined} />
        </>
      ) : lowest != null ? (
        <Stepper label="Reps" value={formatSetReps(moveReps(exercise.setReps, reps))} type={{ value: lowest + reps, min: 1, max: 500, onType: (n) => set({ reps: n - lowest })() }} onDecrease={lowest + reps > 1 ? set({ reps: reps - 1 }) : undefined} onIncrease={set({ reps: reps + 1 })} />
      ) : null}
      <Stepper label="Sets" value={String(sets)} type={{ value: sets, min: 1, max: 20, onType: (n) => set({ sets: n })() }} onDecrease={sets > 1 ? set({ sets: sets - 1 }) : undefined} onIncrease={sets < 20 ? set({ sets: sets + 1 }) : undefined} />
      {withRir && rir != null ? <Stepper label="RIR" hint="Reps left before failure" value={String(rir)} type={{ value: rir, min: 0, max: 10, decimal: true, onType: (n) => set({ rir: n })() }} onDecrease={rir > 0 ? set({ rir: Math.max(0, Math.round((rir - 1) * 100) / 100) }) : undefined} onIncrease={rir < 10 ? set({ rir: Math.min(10, Math.round((rir + 1) * 100) / 100) }) : undefined} /> : null}
    </>
  );
}
