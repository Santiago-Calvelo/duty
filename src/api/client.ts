import { API_URL } from '@/auth/config';
import { loadToken } from '@/auth/storage';
import { fromServer, toServer } from '@/domain/units';

/** La sesión ya no es válida: hay que volver a iniciar sesión. */
export class UnauthorizedError extends Error {}

/** Respuesta de error del servidor. */
export class ApiError extends Error {
  constructor(readonly status: number, path: string) {
    super(`API ${status} ${path}`);
  }
}

/** Llamada a la API de Duty con el token de sesión (todos los endpoints de datos exigen sesión). */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await loadToken();
  if (!token) throw new UnauthorizedError();
  const res = await fetch(`${API_URL}${path}`, { ...init, headers: { ...init.headers, authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new UnauthorizedError();
  if (!res.ok) throw new ApiError(res.status, path);
  return fromServer((await res.json()) as T);
}

/** Igual que `api`, con cuerpo JSON. */
export const send = <T>(method: 'POST' | 'PUT', path: string, body: object) =>
  api<T>(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(toServer(body)) });
