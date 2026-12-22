import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { UnauthorizedError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';

/** Carga datos de la API cada vez que la pantalla toma el foco: al volver de editar, se ve lo nuevo. `load` debe ser estable. */
export function useApiData<T>(load: () => Promise<T>) {
  const { signOut } = useAuth();
  const [data, setData] = useState<T | undefined>();
  const [failed, setFailed] = useState(false);

  const reload = useCallback(
    () =>
      load().then(
        (d) => {
          setData(d);
          setFailed(false);
        },
        (err) => {
          if (err instanceof UnauthorizedError) signOut();
          else setFailed(true);
        },
      ),
    [load, signOut],
  );
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  return { data, failed, reload };
}
