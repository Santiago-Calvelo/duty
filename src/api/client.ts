import { API_URL } from '@/auth/config';
import { loadToken } from '@/auth/storage';

/** La sesión ya no es válida: hay que volver a iniciar sesión. */
export class UnauthorizedError extends Error {}

/** Llamada a la API de Duty con el token de sesión (todos los endpoints de datos exigen sesión). */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await loadToken();
  if (!token) throw new UnauthorizedError();
  const res = await fetch(`${API_URL}${path}`, { ...init, headers: { ...init.headers, authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new UnauthorizedError();
  if (!res.ok) throw new Error(`API ${res.status} ${path}`);
  return (await res.json()) as T;
}
