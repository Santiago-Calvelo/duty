import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { UnauthorizedError } from '@/api/client';
import { getSyncStatus, requestSync, type SyncState } from '@/api/hevy';
import { useAuth } from '@/auth/auth-context';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { formatShortDate } from '@/domain/format';
import { spacing } from '@/theme';

const POLL_MS = 2000;

function syncLine(sync: SyncState | null, failed: boolean): string {
  if (failed) return 'Could not reach the server. Try again.';
  if (!sync) return ' ';
  if (sync.status === 'running') return 'Syncing…';
  if (sync.status === 'error') return sync.error === 'rate_limited' ? 'Hevy is limiting requests. Try again in a few minutes.' : 'The last sync failed. Try again.';
  return sync.finishedAt ? `Last synced ${formatShortDate(sync.finishedAt)}` : 'Not synced yet';
}

/** Trae de Hevy rutinas y entrenos solo cuando el usuario lo pide; el servidor dice cuánto falta para repetir. */
export function SyncButton({ onSynced }: { onSynced: () => unknown }) {
  const { signOut } = useAuth();
  const [sync, setSync] = useState<SyncState | null>(null);
  const [wait, setWait] = useState(0);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    (request: () => Promise<SyncState>) =>
      request().then(
        (s) => {
          setSync(s);
          setWait(s.waitSeconds);
          setFailed(false);
        },
        (err) => {
          if (err instanceof UnauthorizedError) signOut();
          else setFailed(true);
        },
      ),
    [signOut],
  );
  useFocusEffect(
    useCallback(() => {
      load(getSyncStatus);
    }, [load]),
  );

  const running = sync?.status === 'running';
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => load(getSyncStatus), POLL_MS);
    return () => clearInterval(id);
  }, [running, load]);

  // Al terminar una sync, la pantalla relee lo suyo.
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !running) onSynced();
    wasRunning.current = running;
  }, [running, onSynced]);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const waiting = !running && wait > 0;
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="secondary" color={failed || sync?.status === 'error' ? 'error' : 'textMuted'} accessibilityLiveRegion="polite">
        {syncLine(sync, failed)}
      </AppText>
      <Button
        label={waiting ? `Sync again in ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}` : 'Sync now'}
        icon="sync"
        variant="secondary"
        loading={running}
        disabled={waiting}
        onPress={() => load(requestSync)}
      />
    </View>
  );
}
