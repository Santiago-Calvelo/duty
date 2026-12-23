import { useState } from 'react';

import { UnauthorizedError } from '@/api/client';
import { editExercise, type WeekExercise } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet } from '@/components/ui/sheet';
import { prescription } from '@/domain/program';

import { adjustmentOf, ExerciseSteppers } from './exercise-steppers';

const SCOPES = [
  { value: 'week', label: 'Only this week' },
  { value: 'onward', label: 'From now on' },
] as const;

export interface AdjustExerciseProps {
  programId: string;
  week: number;
  stepKg: number;
  exercise: WeekExercise;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
  /** Abre la tabla con todas las semanas. */
  onEditWeeks: () => void;
}

/** Ajuste rápido de un ejercicio: peso, reps y sets con botones, para esta semana o para todas las que siguen. */
export function AdjustExercise({ programId, week, stepKg, exercise: e, onClose, onSaved, onEditWeeks }: AdjustExerciseProps) {
  const { signOut } = useAuth();
  const [value, setValue] = useState(() => adjustmentOf(e));
  const [scope, setScope] = useState<'week' | 'onward'>('onward');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const { kg, reps, top, sets } = value;
  const changed = kg !== e.kg || reps !== 0 || top !== 0 || sets !== e.sets;

  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await editExercise(programId, e.routineId, e.position, { shift: { week, onward: scope === 'onward', kg: (kg ?? 0) - (e.kg ?? 0), reps, repsTop: top, sets: sets - e.sets } });
      await onSaved();
      onClose();
    } catch (err) {
      if (err instanceof UnauthorizedError) signOut();
      else setFailed(true);
      setSaving(false);
    }
  };

  return (
    <Sheet onClose={onClose}>
      <SectionHeader title={e.title} subtitle={`${week === 1 ? 'Your routine' : 'Last week'}: ${prescription(e.previous)}`} />
      <ExerciseSteppers exercise={e} value={value} onChange={setValue} stepKg={stepKg} />
      <SegmentedControl options={SCOPES} value={scope} onChange={setScope} accessibilityLabel="Apply the change to" />
      <AppText variant="secondary" color={failed ? 'error' : 'textMuted'} accessibilityLiveRegion="polite">
        {failed ? 'Could not save. Check your connection and try again.' : scope === 'onward' ? 'The next weeks move by the same amount.' : 'The next weeks stay as planned.'}
      </AppText>
      <Button label="Save" loading={saving} disabled={!changed} onPress={save} />
      <Button label="Edit every week" variant="secondary" disabled={saving} onPress={onEditWeeks} />
    </Sheet>
  );
}
