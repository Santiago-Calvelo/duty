import { useEffect, useState } from 'react';

import { ApiError, UnauthorizedError } from '@/api/client';
import { previewProgram, type NewProgram, type ProgramPreview } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';

export const PLAN_CHANGED = 'One of the routines has no exercises, or changed in Hevy. Wait for the sync to finish and try again.';

/** El plan calculado para `body`. Mientras se recalcula queda el anterior, con `stale`. */
export function usePreview(body: NewProgram | null) {
  const { signOut } = useAuth();
  const [result, setResult] = useState<{ key: string; preview: ProgramPreview } | null>(null);
  const [error, setError] = useState<{ key: string; text: string } | null>(null);
  // El nombre y el inicio no cambian el plan: no hace falta pedirlo otra vez.
  const key = body && JSON.stringify({ ...body, name: 'x', objective: '', startDate: '2026-01-05' });
  useEffect(() => {
    if (!key) return;
    let old = false;
    const timer = setTimeout(() => {
      previewProgram(JSON.parse(key)).then(
        (preview) => old || setResult({ key, preview }),
        (err) => {
          if (old) return;
          if (err instanceof UnauthorizedError) signOut();
          else setError({ key, text: err instanceof ApiError && err.status === 409 ? PLAN_CHANGED : 'Could not calculate the weeks. Check your connection, go back and try again.' });
        },
      );
    }, 200);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [key, signOut]);
  return { preview: result?.preview ?? null, stale: result?.key !== key, error: error?.key === key && result?.key !== key ? error!.text : null };
}
