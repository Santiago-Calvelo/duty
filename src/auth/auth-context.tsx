import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { API_URL } from './config';
import { requestSync } from '@/api/hevy';
import { setWeightUnit } from '@/domain/units';
import { clearSession, loadProfile, loadToken, saveProfile, saveToken, type Profile } from './storage';

/** `null`: sin conexión o error de red. `'unauthorized'`: la sesión ya no es válida. */
async function fetchProfile(token: string): Promise<Profile | 'unauthorized' | null> {
  try {
    const res = await fetch(`${API_URL}/me`, { headers: { authorization: `Bearer ${token}` } });
    if (res.status === 401) return 'unauthorized';
    if (!res.ok) return null;
    const { username, profilePicUrl, weightUnit } = await res.json();
    return { username, profilePicUrl, weightUnit };
  } catch {
    return null;
  }
}

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';
export type AuthError = 'denied' | 'failed';

interface AuthValue {
  status: AuthStatus;
  /** El login está en curso (navegador abierto o canje del código). */
  busy: boolean;
  error: AuthError | null;
  /** Cuenta de Hevy conectada (guardada en el dispositivo); `null` si aún no se conoce. */
  profile: Profile | null;
  /** Abre Hevy para autorizar. En web redirige la pestaña; vuelve por la ruta `/auth`. */
  signIn: () => Promise<void>;
  /** Canjea el código de un solo uso que el backend entrega al volver de Hevy. */
  /** `false` si el canje falló; `true` si se completó o el código ya se está procesando. */
  completeLogin: (code: string) => Promise<boolean>;
  /** Registra que Hevy devolvió un error (p. ej. `access_denied`). */
  failLogin: (error: string) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

// El código es de un solo uso: en nativo puede llegar por el navegador y por el deep link.
const handledCodes = new Set<string>();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthError | null>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const setProfile = useCallback((next: Profile | null) => {
    setWeightUnit(next?.weightUnit);
    setProfileState(next);
  }, []);

  const signOut = useCallback(async () => {
    await clearSession();
    setProfile(null);
    setStatus('signedOut');
  }, [setProfile]);

  // Con sesión guardada se muestra el perfil en caché y se refresca en segundo plano si hay red.
  useEffect(() => {
    (async () => {
      const token = await loadToken().catch(() => null);
      if (!token) return setStatus('signedOut');
      setProfile(await loadProfile());
      setStatus('signedIn');
      const fresh = await fetchProfile(token);
      if (fresh === 'unauthorized') return signOut();
      if (fresh) {
        setProfile(fresh);
        saveProfile(fresh).catch(() => {});
      }
    })();
  }, [signOut, setProfile]);

  const failLogin = useCallback((reason: string) => setError(reason === 'access_denied' ? 'denied' : 'failed'), []);

  const completeLogin = useCallback(async (code: string) => {
    if (handledCodes.has(code)) return true;
    handledCodes.add(code);
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/auth/exchange`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const { token } = await res.json();
      await saveToken(token);
      // Solo al conectar la cuenta se importa sin pedirlo; después, con el botón de sincronizar.
      requestSync().catch(() => {});
      // El perfil es accesorio: si falla se muestra al reabrir con red.
      const fresh = await fetchProfile(token);
      if (fresh && fresh !== 'unauthorized') {
        setProfile(fresh);
        saveProfile(fresh).catch(() => {});
      }
      setError(null);
      setStatus('signedIn');
      return true;
    } catch {
      // Se libera el código para poder reintentar si el fallo fue de red.
      handledCodes.delete(code);
      setError('failed');
      return false;
    } finally {
      setBusy(false);
    }
  }, [setProfile]);

  const signIn = useCallback(async () => {
    setError(null);
    const startUrl = `${API_URL}/auth/hevy/start`;
    if (Platform.OS === 'web') {
      window.location.assign(`${startUrl}?client=web`);
      return;
    }
    setBusy(true);
    try {
      const result = await WebBrowser.openAuthSessionAsync(startUrl, Linking.createURL('auth'));
      if (result.type !== 'success') return;
      const { code, error: reason } = Linking.parse(result.url).queryParams ?? {};
      if (typeof code === 'string') await completeLogin(code);
      else failLogin(typeof reason === 'string' ? reason : 'failed');
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  }, [completeLogin, failLogin]);

  const value = useMemo(
    () => ({ status, busy, error, profile, signIn, completeLogin, failLogin, signOut }),
    [status, busy, error, profile, signIn, completeLogin, failLogin, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
