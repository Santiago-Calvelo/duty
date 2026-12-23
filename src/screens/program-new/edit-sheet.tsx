import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { WeekSummary } from '@/api/programs';
import { Icon } from '@/components/icons/icon';
import { adjustmentOf, ExerciseSteppers } from '@/components/program/exercise-steppers';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet } from '@/components/ui/sheet';
import type { DraftEdit, WeekWarning } from '@/domain/planner';
import { lowestReps, moveReps, prescription, sharedRange } from '@/domain/program';
import { borderWidth, createStyles, minTouchTarget, radius, spacing, useTheme } from '@/theme';

export interface EditSheetProps {
  title: string;
  week: number;
  now: WeekSummary;
  planned: WeekSummary;
  /** La semana está distinta de lo que propuso DUTY. */
  edited: boolean;
  stepKg: number;
  /** Ya hay un cambio de solo esta semana: se puede pasar a las siguientes sin tocar nada. */
  canSpread: boolean;
  /** Lo que no cierra de cómo quedaría la semana. */
  warn: (next: WeekSummary) => WeekWarning | null;
  onSave: (change: Pick<DraftEdit, 'onward' | 'kg' | 'reps' | 'repsMax' | 'sets' | 'rir'>) => void;
  onReset: (onward: boolean) => void;
  onClose: () => void;
}

/** Cambia un ejercicio en una semana, o también en las que siguen, antes de crear el programa. */
export function EditSheet({ title, week, now, planned, edited, stepKg, canSpread, warn, onSave, onReset, onClose }: EditSheetProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [value, setValue] = useState(() => adjustmentOf(now));
  const [scope, setScope] = useState<'week' | 'onward'>('week');
  const onward = scope === 'onward';
  const change = {
    ...(value.kg !== now.kg && value.kg != null && { kg: value.kg }),
    ...((value.reps || value.top) && { reps: lowestReps(now)! + value.reps }),
    ...(value.top && { repsMax: sharedRange(now.setReps)!.max + value.reps + value.top }),
    ...(value.sets !== now.sets && { sets: value.sets }),
    ...(value.rir !== now.rir && value.rir != null && { rir: value.rir }),
  };
  const warning = warn({ ...value, setReps: moveReps(now.setReps, value.reps, value.top) });
  const fix = () => {
    const { label: _, reps, ...rest } = warning!.fix;
    setValue({ ...value, ...rest, ...(reps != null && { reps: reps - lowestReps(now)! }) });
  };
  return (
    <Sheet onClose={onClose}>
      {/* Arriba de todo: el panel crece hacia arriba y los controles no se mueven. */}
      {warning ? (
        <View accessibilityLiveRegion="polite" style={styles.warning}>
          <Icon name="warning" size={22} color={colors.warning} />
          <View style={styles.texts}>
            <AppText variant="bodyStrong">{warning.title}</AppText>
            <AppText variant="secondary" color="textMuted">
              {warning.detail}
            </AppText>
            <Pressable accessibilityRole="button" onPress={fix} style={({ pressed }) => [styles.link, pressed && { opacity: 0.8 }]}>
              <AppText variant="bodyStrong" color="primary">
                {warning.fix.label}
              </AppText>
            </Pressable>
          </View>
        </View>
      ) : null}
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
      <Button label={warning ? 'Save anyway' : 'Save'} disabled={!Object.keys(change).length && !(onward && canSpread)} onPress={() => onSave({ onward, ...change })} />
      {edited ? <Button label="Back to what Duty planned" variant="secondary" onPress={() => onReset(onward)} /> : null}
    </Sheet>
  );
}

const useStyles = createStyles((t) => ({
  warning: { flexDirection: 'row', gap: spacing.sm, padding: spacing.sm, paddingBottom: 0, borderRadius: radius.sm, borderWidth: borderWidth.hairline, borderColor: t.colors.warning },
  texts: { flex: 1 },
  link: { minHeight: minTouchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
}));
