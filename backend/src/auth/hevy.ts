import { env } from '../env';
import { prisma } from '../db';
import { decrypt, encrypt } from './crypto';

const AUTHORIZE_URL = 'https://hevy.com/oauth/authorize';
const TOKEN_URL = 'https://hevy.com/api/token';

// Debe coincidir con los scopes configurados en la app OAuth de Hevy.
export const HEVY_SCOPES = 'modify-workout modify-routine read-exercise read-profile';

export interface HevyTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  // Solo vienen en el intercambio inicial, no en los refresh.
  user_id?: string;
  username?: string;
  profile_pic?: string | null;
}

export const callbackUrl = () => `${env.publicUrl}/oauth/callback`;

export function authorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env.hevyClientId,
    redirect_uri: callbackUrl(),
    state,
  });
  return `${AUTHORIZE_URL}?${params}`;
}

/** Hevy ya no acepta la conexión: hay que volver a entrar. Si el usuario revocó el acceso, sus datos ya se borraron. */
export class HevyDisconnected extends Error {}

class TokenError extends Error {
  constructor(readonly status: number, readonly code: unknown) {
    super(`Hevy token endpoint respondió ${status} ${code}`);
  }
}

async function tokenRequest(body: Record<string, string>): Promise<HevyTokens> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      ...body,
      client_id: env.hevyClientId,
      client_secret: env.hevyClientSecret,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new TokenError(res.status, (await res.json().catch(() => null))?.error);
  return (await res.json()) as HevyTokens;
}

export const exchangeCode = (code: string) =>
  tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: callbackUrl() });

const expiryFrom = (expiresIn: number) => new Date(Date.now() + expiresIn * 1000);

export async function saveTokens(userId: string, t: HevyTokens) {
  const data = {
    accessTokenEnc: encrypt(t.access_token),
    refreshTokenEnc: encrypt(t.refresh_token),
    expiresAt: expiryFrom(t.expires_in),
    scopes: HEVY_SCOPES,
    refreshPendingSince: null,
  };
  await prisma.hevyCredential.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}

const DAY_MS = 24 * 3600_000;
// Cuánto se conservan los datos si el rechazo pudo ser por un refresh perdido y no por una desconexión (docs/06, V-16).
const DOUBT_MS = 7 * DAY_MS;

// Devuelve un access token vigente de Hevy. El refresh token es de un solo uso, así que
// el refresh se serializa por usuario con un bloqueo de fila: dos llamadas concurrentes
// no pueden gastar el mismo refresh token.
// `rejected`: token que Hevy acaba de rechazar; se refresca aunque no haya vencido.
export async function getHevyAccessToken(userId: string, rejected?: string): Promise<string> {
  const result = await prisma.$transaction(
    async (tx): Promise<{ token: string } | { lost: unknown } | null> => {
      await tx.$queryRaw`SELECT "userId" FROM hevy_credential WHERE "userId" = ${userId}::uuid FOR UPDATE`;
      const cred = await tx.hevyCredential.findUnique({ where: { userId } });
      if (!cred) return null; // la borró la llamada que tenía el turno
      const current = decrypt(cred.accessTokenEnc);
      if (current !== rejected && cred.expiresAt.getTime() - Date.now() > 60_000) return { token: current };

      let lost: unknown;
      const t = await tokenRequest({
        grant_type: 'refresh_token',
        refresh_token: decrypt(cred.refreshTokenEnc),
      }).catch((err) => {
        // Solo `invalid_grant` es del usuario: otros errores (p. ej. `invalid_client`) son nuestros y no deben borrar nada.
        // shortcut: es el código estándar de OAuth; Hevy no documenta el suyo, confirmarlo con V-14.
        if (err instanceof TokenError && err.code === 'invalid_grant') return null;
        if (err instanceof TokenError && err.status < 500) throw err;
        // Sin respuesta clara: Hevy pudo haber gastado el refresh token sin que llegara el nuevo.
        lost = err;
        return null;
      });
      if (lost) {
        // Se guarda antes de soltar el bloqueo: la próxima llamada tiene que saberlo.
        await tx.hevyCredential.update({ where: { userId }, data: { refreshPendingSince: cred.refreshPendingSince ?? new Date() } });
        return { lost };
      }
      if (!t) {
        if (cred.refreshPendingSince && Date.now() - cred.refreshPendingSince.getTime() < DOUBT_MS) return null;
        // Términos de Hevy §9: al terminar la conexión se borran sus datos. El resto de tablas cae en cascada.
        // Incluye los programas: se generan a partir de sus rutinas y guardan una copia de ellas.
        await tx.user.delete({ where: { id: userId } });
        return null;
      }
      await tx.hevyCredential.update({
        where: { userId },
        data: {
          accessTokenEnc: encrypt(t.access_token),
          refreshTokenEnc: encrypt(t.refresh_token),
          expiresAt: expiryFrom(t.expires_in),
          refreshPendingSince: null,
        },
      });
      return { token: t.access_token };
    },
    // Incluye la espera del turno: cada llamada a Hevy puede tardar 10 s, y cortar después de ella perdería el token.
    { timeout: 60_000 },
  );
  if (!result) throw new HevyDisconnected();
  if ('lost' in result) throw result.lost;
  return result.token;
}

// Quien revoca en Hevy y no vuelve a abrir la app no dispara ninguna petición: el refresh de las cuentas inactivas lo detecta.
export async function purgeDisconnected() {
  const idle = await prisma.hevyCredential.findMany({
    where: { expiresAt: { lt: new Date(Date.now() - DAY_MS) } },
    select: { userId: true },
  });
  for (const { userId } of idle) {
    await getHevyAccessToken(userId).catch((err) => {
      if (!(err instanceof HevyDisconnected)) console.error('purge failed', err);
    });
  }
}
