import { useCallback, useEffect, useState } from 'react';

import { getSyncStatus, getWorkouts, startSync, type SyncState, type WorkoutSummary } from '@/api/hevy';
import { UnauthorizedError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';

const POLL_MS = 2000;

/** Estado de la sincronización con Hevy y los entrenamientos importados (paginados desde el backend). */
export function useHevyData() {
  const { signOut } = useAuth();
  const [sync, setSync] = useState<SyncState | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(0);

  const fail = useCallback(
    (err: unknown) => {
      if (err instanceof UnauthorizedError) signOut();
      else setFailed(true);
    },
    [signOut],
  );

  const loadPage = useCallback(
    (n: number) =>
      getWorkouts(n)
        .then((res) => {
          setPage(res.page);
          setWorkouts((prev) => (n === 1 ? res.workouts : [...prev, ...res.workouts]));
          setTotal(res.total);
          setPageCount(res.pageCount);
          setFailed(false);
        })
        .catch(fail),
    [fail],
  );

  // Estado de la sync al abrir la pantalla; mientras corre, se consulta cada POLL_MS.
  const running = sync?.status === 'running';
  useEffect(() => {
    if (sync && !running) return;
    const tick = (): Promise<void> =>
      getSyncStatus()
        // Si el servidor no tiene registro (p. ej. se reinició), se sincroniza; el backend ignora si ya hay una en curso.
        .then((s) => (s.status === 'never' ? startSync() : s))
        .then((s) => {
          setSync(s);
          setFailed(false);
        })
        .catch(fail);
    if (!sync) {
      tick();
      return;
    }
    const id = setInterval(tick, POLL_MS);
    return () => clearInterval(id);
  }, [sync, running, fail]);

  // La primera página, y de nuevo cada vez que una sync termina (puede haber entrenamientos nuevos).
  const finishedAt = sync?.status === 'running' ? null : (sync?.finishedAt ?? sync?.status ?? null);
  useEffect(() => {
    if (finishedAt) loadPage(1);
  }, [finishedAt, loadPage]);

  const syncNow = useCallback(async () => {
    try {
      setSync(await startSync());
    } catch (err) {
      fail(err);
    }
  }, [fail]);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    await loadPage(page + 1);
    setLoadingMore(false);
  }, [loadPage, page]);

  return { sync, workouts, total, hasMore: page < pageCount, loadingMore, failed, syncNow, loadMore };
}
