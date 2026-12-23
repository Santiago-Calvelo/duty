import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { deleteProgram, publishWeek } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { BarList } from '@/components/ui/bar-list';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { ListRow } from '@/components/ui/list-row';
import { Surface } from '@/components/ui/surface';
import { formatKg, formatMuscle, formatShortDate } from '@/domain/format';
import { currentMesocycle } from '@/domain/program';
import type { Program } from '@/domain/types';
import { spacing } from '@/theme';

type Section = 'muscles' | 'load' | 'settings';

/** Datos y opciones del programa que no hacen falta cada semana: plegados. */
export function PlanExtras({ program, onChanged, onDeleted }: { program: Program; onChanged: () => Promise<unknown>; onDeleted: () => void }) {
  const [open, setOpen] = useState<Section | null>(null);
  const block = currentMesocycle(program);
  const hasLoad = block.weeks.some((w) => w.tonnageKg > 0);
  const row = (section: Section, title: string, line: string) => (
    <ListRow appearance="plain" title={title} lines={[line]} end={open === section ? 'chevronDown' : 'chevronRight'} expanded={open === section} onPress={() => setOpen(open === section ? null : section)} />
  );
  return (
    <Surface style={styles.card}>
      {row('muscles', 'Sets per muscle', `Week ${program.currentWeek}`)}
      {open === 'muscles' ? (
        <View style={styles.content}>
          <BarList items={program.weeks[program.currentWeek - 1].muscles.map((m) => ({ key: m.muscle, label: formatMuscle(m.muscle), value: m.sets }))} />
          <AppText variant="secondary" color="textMuted">
            Each exercise counts for its main muscle.
          </AppText>
        </View>
      ) : null}
      {hasLoad ? row('load', 'Weekly load in kg', program.mesocycles[program.weeks[program.currentWeek - 1].mesocycle].name) : null}
      {open === 'load' ? (
        <View style={styles.content}>
          <BarList items={block.weeks.map((w) => ({ key: String(w.index), label: `Week ${w.index}${w.deload ? ', deload' : ''}`, value: w.tonnageKg, text: formatKg(w.tonnageKg), highlighted: w.index === program.currentWeek }))} />
          <AppText variant="secondary" color="textMuted">
            Weight × reps of the work sets. A rep range counts as its midpoint.
          </AppText>
        </View>
      ) : null}
      {row('settings', 'Plan settings', 'Restore your routines or delete the plan')}
      {open === 'settings' ? <Settings program={program} onChanged={onChanged} onDeleted={onDeleted} /> : null}
    </Surface>
  );
}

function Settings({ program, onChanged, onDeleted }: { program: Program; onChanged: () => Promise<unknown>; onDeleted: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const inHevy = program.routines.some((r) => r.published);
  // Restaurar reemplaza lo que haya en Hevy, también lo que el usuario cambió allí: el aviso lo dice.
  const restore = async () => {
    const results = await publishWeek(program.id, 0, program.routines.map((r) => r.id)).catch(() => null);
    const unsent = results?.filter((r) => r.status !== 'synced').map((r) => r.title);
    setError(!results ? 'Could not reach the server. Try again.' : unsent?.length ? `Could not restore: ${unsent.join(', ')}. Try again in 5 minutes.` : null);
    await onChanged();
    return !!results && !unsent?.length;
  };
  const remove = () => deleteProgram(program.id).then(onDeleted, () => setError('Could not delete the plan. Try again.'));
  // Sin las rutinas restauradas no se borra: el plan guarda cómo eran.
  const restoreAndRemove = async () => {
    if (await restore()) await remove();
  };
  return (
    <View style={styles.content}>
      <AppText color="textMuted">{[program.objective && `Goal: ${program.objective}`, `Starts ${formatShortDate(`${program.startDate}T00:00`)}`].filter(Boolean).join('. ')}</AppText>
      {error ? (
        <AppText color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      {inHevy ? (
        <ConfirmButton
          label="Restore original routines"
          message="Your routines in Hevy go back to how they were when you created this plan. Any change made to them in Hevy since then is lost. The plan stays in Duty."
          confirmLabel="Restore in Hevy"
          onConfirm={restore}
        />
      ) : null}
      <ConfirmButton
        label="Delete plan"
        message={`The plan is deleted and cannot be recovered.${inHevy ? ' Your routines in Hevy can go back to how they were when you created it; any change made to them in Hevy since then is lost.' : ''}`}
        confirmLabel={inHevy ? 'Restore routines and delete' : 'Delete plan'}
        onConfirm={inHevy ? restoreAndRemove : remove}
        other={inHevy ? { label: 'Delete plan only', onConfirm: remove } : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 0 },
  content: { gap: spacing.sm, paddingBottom: spacing.md },
});
