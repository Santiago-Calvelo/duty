import { getHevyAccessToken } from '../auth/hevy';

const API = 'https://api.hevyapp.com';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Ventana deslizante: como máximo `budget` peticiones por `windowMs`. Hevy cuenta 1.000 / 5 min por IP,
 * compartido por todos los usuarios, así que el presupuesto es global.
 * shortcut: vive en memoria (una sola instancia del backend); con varias instancias moverlo a Redis/Postgres.
 */
export function createLimiter(budget: number, windowMs: number) {
  const sent: number[] = [];
  return async function acquire() {
    for (;;) {
      const now = Date.now();
      while (sent.length && sent[0] <= now - windowMs) sent.shift();
      if (sent.length < budget) return void sent.push(now);
      await sleep(sent[0] + windowMs - now + 5);
    }
  };
}

// 800 de 1.000: deja margen para otras llamadas (p. ej. el webhook).
const acquire = createLimiter(800, 5 * 60_000);

// La documentación de Hevy no detalla los reintentos del 429: espera exponencial, o Retry-After si viene.
export const retry = { max: 3, baseMs: 1000 };

export class HevyRateLimited extends Error {}

export class HevyHttpError extends Error {
  constructor(readonly status: number, path: string, detail = '') {
    super(`Hevy ${status} ${path} ${detail}`.trim());
  }
}

export function hevyGet<T>(userId: string, path: string, query: Record<string, string | number> = {}): Promise<T> {
  const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]));
  return hevyRequest<T>(userId, `${path}?${qs}`);
}

export const hevyPut = <T>(userId: string, path: string, body: object) =>
  hevyRequest<T>(userId, path, { method: 'PUT', body: JSON.stringify(body) });

async function hevyRequest<T>(userId: string, path: string, init: { method?: string; body?: string } = {}): Promise<T> {
  let rejected: string | undefined;
  for (let attempt = 0; ; attempt++) {
    await acquire();
    const token = await getHevyAccessToken(userId, rejected);
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, ...(init.body && { 'content-type': 'application/json' }) },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return (await res.json()) as T;
    // Token rechazado antes de vencer: el refresh distingue un acceso revocado de un fallo puntual.
    if (res.status === 401 && !rejected) {
      rejected = token;
      continue;
    }
    if (res.status === 429) {
      if (attempt >= retry.max) throw new HevyRateLimited(`Hevy 429 ${path}`);
      const after = Number(res.headers.get('retry-after'));
      await sleep(after > 0 ? after * 1000 : retry.baseMs * 2 ** attempt);
      continue;
    }
    throw new HevyHttpError(res.status, path, (await res.text().catch(() => '')).slice(0, 500));
  }
}
