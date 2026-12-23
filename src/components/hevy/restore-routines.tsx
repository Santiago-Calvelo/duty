import { useState } from 'react';

import { getPrograms, restoreRoutines } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { useApiData } from '@/hooks/use-api-data';
import { spacing } from '@/theme';

const load = () => getPrograms().then((all) => all.filter((p) => p.inHevy));

/** Devuelve las rutinas de Hevy a como estaban al crear cada plan que las cambió. */
export function RestoreRoutines({ onRestored }: { onRestored: () => unknown }) {
  const { data, reload } = useApiData(load);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  if (!data?.length && !result) return null;

  const restore = async (id: string) => {
    const error = await restoreRoutines(id);
    setResult(error ? { ok: false, text: error } : { ok: true, text: 'Your routines in Hevy are back to the originals.' });
    await reload();
    onRestored();
    return !error;
  };

  return (
    <Surface style={{ gap: spacing.sm }}>
      <SectionHeader title="Original routines" />
      {result ? (
        <AppText color={result.ok ? 'success' : 'error'} accessibilityLiveRegion="polite">
          {result.text}
        </AppText>
      ) : null}
      {data?.map((p) => (
        <ConfirmButton
          key={p.id}
          label={data.length > 1 ? `Restore routines of ${p.name}` : 'Restore original routines'}
          message={`Your routines in Hevy go back to how they were when you created ${p.name}. Any change made to them in Hevy since then is lost. The plan stays in Duty.`}
          confirmLabel="Restore in Hevy"
          onConfirm={() => restore(p.id)}
        />
      ))}
    </Surface>
  );
}
