import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { API_URL } from './config';
import { clearToken, loadToken, saveToken } from './storage';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';
export type AuthError = 'denied' | 'failed';

interface AuthValue {
  status: AuthStatus;
  /** El login está en curso (navegador abierto o canje del código). */
  busy: boolean;
  error: AuthError | null;
  /** Abre Hevy para autorizar. En web redirige la pestaña; vuelve por la ruta `/auth`. */
  signIn: () => Promise<void>;
  /** Canjea el código de un solo uso que el backend entrega al volver de Hevy. */
  completeLogin: (code: string) => Promise<void>;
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

  useEffect(() => {
    loadToken().then((token) => setStatus(token ? 'signedIn' : 'signedOut'), () => setStatus('signedOut'));
  }, []);

  const failLogin = useCallback((reason: string) => setError(reason === 'access_denied' ? 'denied' : 'failed'), []);

  const completeLogin = useCallback(async (code: string) => {
    if (handledCodes.has(code)) return;
    handledCodes.add(code);
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/auth/exchange`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) throw new Error(String(res.status));
      await saveToken((await res.json()).token);
      setError(null);
      setStatus('signedIn');
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  }, []);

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

  const signOut = useCallback(async () => {
    await clearToken();
    setStatus('signedOut');
  }, []);

  const value = useMemo(
    () => ({ status, busy, error, signIn, completeLogin, failLogin, signOut }),
    [status, busy, error, signIn, completeLogin, failLogin, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
