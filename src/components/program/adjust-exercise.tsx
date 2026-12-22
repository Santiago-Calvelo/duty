import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UnauthorizedError } from '@/api/client';
import { editExercise, type WeekExercise } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Stepper } from '@/components/ui/stepper';
import { formatSetReps, nextLoad, prescription } from '@/domain/program';
import { borderWidth, createStyles, maxContentWidth, radius, spacing } from '@/theme';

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
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const [kg, setKg] = useState(e.kg);
  const [reps, setReps] = useState(0);
  const [sets, setSets] = useState(e.sets);
  const [scope, setScope] = useState<'week' | 'onward'>('onward');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const lowest = Math.min(...e.setReps.flatMap((r) => r.min ?? r.max ?? []));
  const hasReps = Number.isFinite(lowest);
  const changed = kg !== e.kg || reps !== 0 || sets !== e.sets;

  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await editExercise(programId, e.routineId, e.position, { shift: { week, onward: scope === 'onward', kg: (kg ?? 0) - (e.kg ?? 0), reps, sets: sets - e.sets } });
      await onSaved();
      onClose();
    } catch (err) {
      if (err instanceof UnauthorizedError) signOut();
      else setFailed(true);
      setSaving(false);
    }
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.outside} />
        <ScrollView style={styles.sheet} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <SectionHeader title={e.title} subtitle={`${week === 1 ? 'Your routine' : 'Last week'}: ${prescription(e.previous)}`} />
          {kg != null ? <Stepper label="Weight" value={`${kg} kg`} onDecrease={kg > 0 ? () => setKg(nextLoad(kg, stepKg, -1)) : undefined} onIncrease={kg < 1000 ? () => setKg(nextLoad(kg, stepKg, 1)) : undefined} /> : null}
          {hasReps ? (
            <Stepper
              label="Reps"
              value={formatSetReps(e.setReps.map((r) => ({ min: r.min == null ? null : r.min + reps, max: r.max == null ? null : r.max + reps })))}
              onDecrease={lowest + reps > 1 ? () => setReps(reps - 1) : undefined}
              onIncrease={() => setReps(reps + 1)}
            />
          ) : null}
          <Stepper label="Sets" value={String(sets)} onDecrease={sets > 1 ? () => setSets(sets - 1) : undefined} onIncrease={sets < 20 ? () => setSets(sets + 1) : undefined} />
          <SegmentedControl options={SCOPES} value={scope} onChange={setScope} accessibilityLabel="Apply the change to" />
          <AppText variant="secondary" color={failed ? 'error' : 'textMuted'} accessibilityLiveRegion="polite">
            {failed ? 'Could not save. Check your connection and try again.' : scope === 'onward' ? 'The next weeks move by the same amount.' : 'The next weeks stay as planned.'}
          </AppText>
          <Button label="Save" loading={saving} disabled={!changed} onPress={save} />
          <Button label="Edit every week" variant="secondary" disabled={saving} onPress={onEditWeeks} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2, 9, 14, 0.7)' },
  outside: { flex: 1, minHeight: spacing.xxl },
  sheet: {
    flexGrow: 0,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  content: { gap: spacing.sm, padding: spacing.md },
}));
