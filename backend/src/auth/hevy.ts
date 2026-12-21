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

async function tokenRequest(body: Record<string, string>): Promise<HevyTokens> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      ...body,
      client_id: env.hevyClientId,
      client_secret: env.hevyClientSecret,
    }),
  });
  if (!res.ok) throw new Error(`Hevy token endpoint respondió ${res.status}`);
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
  };
  await prisma.hevyCredential.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}

// Devuelve un access token vigente de Hevy. El refresh token es de un solo uso, así que
// el refresh se serializa por usuario con un bloqueo de fila: dos llamadas concurrentes
// no pueden gastar el mismo refresh token.
export async function getHevyAccessToken(userId: string): Promise<string> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "userId" FROM hevy_credential WHERE "userId" = ${userId}::uuid FOR UPDATE`;
      const cred = await tx.hevyCredential.findUniqueOrThrow({ where: { userId } });
      if (cred.expiresAt.getTime() - Date.now() > 60_000) return decrypt(cred.accessTokenEnc);

      // Si esto falla, el refresh token anterior sigue siendo válido en Hevy: no se pierde nada.
      const t = await tokenRequest({
        grant_type: 'refresh_token',
        refresh_token: decrypt(cred.refreshTokenEnc),
      });
      await tx.hevyCredential.update({
        where: { userId },
        data: {
          accessTokenEnc: encrypt(t.access_token),
          refreshTokenEnc: encrypt(t.refresh_token),
          expiresAt: expiryFrom(t.expires_in),
        },
      });
      return t.access_token;
    },
    { timeout: 15_000 },
  );
}
