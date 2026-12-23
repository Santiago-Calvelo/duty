import { useState } from 'react';
import { View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Surface } from './surface';

export interface ConfirmButtonProps {
  label: string;
  /** Qué ocurrirá, en una o dos frases. */
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
  /** Otra forma de confirmar, debajo de la principal. */
  other?: { label: string; onConfirm: () => Promise<unknown> };
}

/** Acción que pide confirmación en el sitio (`Alert` no existe en web). */
export function ConfirmButton({ label, message, confirmLabel, onConfirm, other }: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<'confirm' | 'other' | null>(null);
  if (!asking) return <Button label={label} variant="secondary" onPress={() => setAsking(true)} />;
  const run = (which: 'confirm' | 'other', action: () => Promise<unknown>) => async () => {
    setBusy(which);
    await action().finally(() => setBusy(null));
    setAsking(false);
  };
  return (
    <Surface style={{ gap: spacing.sm }}>
      <AppText accessibilityLiveRegion="polite">{message}</AppText>
      <View style={{ gap: spacing.xs }}>
        <Button label={confirmLabel} loading={busy === 'confirm'} disabled={busy === 'other'} onPress={run('confirm', onConfirm)} />
        {other ? <Button label={other.label} variant="secondary" loading={busy === 'other'} disabled={busy === 'confirm'} onPress={run('other', other.onConfirm)} /> : null}
        <Button label="Cancel" variant="secondary" disabled={!!busy} onPress={() => setAsking(false)} />
      </View>
    </Surface>
  );
}
