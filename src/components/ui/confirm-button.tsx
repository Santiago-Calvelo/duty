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
}

/** Acción que pide confirmación en el sitio (`Alert` no existe en web). */
export function ConfirmButton({ label, message, confirmLabel, onConfirm }: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking) return <Button label={label} variant="secondary" onPress={() => setAsking(true)} />;
  const confirm = async () => {
    setBusy(true);
    await onConfirm().finally(() => setBusy(false));
    setAsking(false);
  };
  return (
    <Surface style={{ gap: spacing.sm }}>
      <AppText accessibilityLiveRegion="polite">{message}</AppText>
      <View style={{ gap: spacing.xs }}>
        <Button label={confirmLabel} loading={busy} onPress={confirm} />
        <Button label="Cancel" variant="secondary" disabled={busy} onPress={() => setAsking(false)} />
      </View>
    </Surface>
  );
}
