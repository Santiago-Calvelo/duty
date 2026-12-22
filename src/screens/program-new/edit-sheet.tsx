import { useState } from 'react';

import type { WeekSummary } from '@/api/programs';
import { adjustmentOf, ExerciseSteppers, lowestReps } from '@/components/program/exercise-steppers';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet } from '@/components/ui/sheet';
import type { DraftEdit } from '@/domain/planner';
import { prescription } from '@/domain/program';

export interface EditSheetProps {
  title: string;
  week: number;
  now: WeekSummary;
  planned: WeekSummary;
  /** La semana está distinta de lo que propuso DUTY. */
  edited: boolean;
  stepKg: number;
  onSave: (change: Pick<DraftEdit, 'onward' | 'kg' | 'reps' | 'sets' | 'rir'>) => void;
  onReset: (onward: boolean) => void;
  onClose: () => void;
}

/** Cambia un ejercicio en una semana, o también en las que siguen, antes de crear el programa. */
export function EditSheet({ title, week, now, planned, edited, stepKg, onSave, onReset, onClose }: EditSheetProps) {
  const [value, setValue] = useState(() => adjustmentOf(now));
  const [scope, setScope] = useState<'week' | 'onward'>('week');
  const onward = scope === 'onward';
  const change = {
    ...(value.kg !== now.kg && value.kg != null && { kg: value.kg }),
    ...(value.reps && { reps: lowestReps(now)! + value.reps }),
    ...(value.sets !== now.sets && { sets: value.sets }),
    ...(value.rir !== now.rir && value.rir != null && { rir: value.rir }),
  };
  return (
    <Sheet onClose={onClose}>
      <SectionHeader title={title} subtitle={`Week ${week}. Duty planned ${prescription(planned)}${planned.rir == null ? '' : `, RIR ${planned.rir}`}.`} />
      <ExerciseSteppers exercise={now} value={value} onChange={setValue} stepKg={stepKg} withRir />
      <SegmentedControl
        options={[
          { value: 'week', label: `Only week ${week}` },
          { value: 'onward', label: `From week ${week} on` },
        ]}
        value={scope}
        onChange={setScope}
        accessibilityLabel="Apply the change to"
      />
      <AppText variant="secondary" color="textMuted" accessibilityLiveRegion="polite">
        {onward ? 'The next weeks move by the same amount.' : 'The next weeks stay as planned.'}
      </AppText>
      <Button label="Save" disabled={!Object.keys(change).length} onPress={() => onSave({ onward, ...change })} />
      {edited ? <Button label="Back to what Duty planned" variant="secondary" onPress={() => onReset(onward)} /> : null}
    </Sheet>
  );
}
