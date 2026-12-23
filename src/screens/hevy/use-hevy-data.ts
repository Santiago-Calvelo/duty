import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getRoutines, type RoutineSummary } from '@/api/hevy';
import { UnauthorizedError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';

/** Las rutinas ya importadas (paginadas desde el backend): se muestran sin esperar a Hevy. */
export function useHevyData() {
  const { signOut } = useAuth();
  const [routines, setRoutines] = useState<RoutineSummary[] | undefined>();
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
          setRoutines((prev = []) => (n === 1 ? res.routines : [...prev, ...res.routines]));
          setTotal(res.total);
          setPageCount(res.pageCount);
          setFailed(false);
        })
        .catch(fail),
    [fail],
  );

  const reload = useCallback(() => loadPage(1), [loadPage]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    await loadPage(page + 1);
    setLoadingMore(false);
  }, [loadPage, page]);

  return { routines, total, hasMore: page < pageCount, loadingMore, failed, loadMore, reload };
}
