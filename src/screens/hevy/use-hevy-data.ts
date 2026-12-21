import { useCallback, useEffect, useState } from 'react';

import { getRoutines, getSyncStatus, requestSync, type RoutineSummary, type SyncState } from '@/api/hevy';
import { UnauthorizedError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';

const POLL_MS = 2000;

/**
 * Estado de la sincronización con Hevy y las rutinas importadas (paginadas desde el backend).
 * El usuario no dispara la sync: se pide al abrir la pantalla y el servidor decide si toca (cooldown).
 */
export function useHevyData() {
  const { signOut } = useAuth();
  const [sync, setSync] = useState<SyncState | null>(null);
  const [routines, setRoutines] = useState<RoutineSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);

  const fail = useCallback(
    (err: unknown) => {
      if (err instanceof UnauthorizedError) signOut();
      else setFailed(true);
    },
    [signOut],
  );

  const loadPage = useCallback(
    (n: number) =>
      getRoutines(n)
        .then((res) => {
          setPage(res.page);
          setRoutines((prev) => (n === 1 ? res.routines : [...prev, ...res.routines]));
          setTotal(res.total);
          setPageCount(res.pageCount);
          setFailed(false);
        })
        .catch(fail),
    [fail],
  );

  // Al abrir: se pide la sync (el servidor aplica el cooldown) y se toma su estado.
  useEffect(() => {
    requestSync()
      .then(setSync)
      .catch(fail);
  }, [fail]);

  // Mientras corre, se consulta cada POLL_MS.
  const running = sync?.status === 'running';
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      getSyncStatus()
        .then(setSync)
        .catch(fail);
    }, POLL_MS);
    return () => clearInterval(id);
  }, [running, fail]);

  // La primera página, y de nuevo cada vez que una sync termina (las rutinas pudieron cambiar).
  const settled = sync && sync.status !== 'running' ? (sync.finishedAt ?? sync.status) : null;
  useEffect(() => {
    if (settled) loadPage(1);
  }, [settled, loadPage]);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    await loadPage(page + 1);
    setLoadingMore(false);
  }, [loadPage, page]);

  return { sync, routines, total, hasMore: page < pageCount, loadingMore, failed, loadMore };
}
