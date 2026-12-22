function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name}`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 3011),
  // En Docker (VPS) es 0.0.0.0, para que se llegue a la API desde fuera del contenedor.
  host: process.env.HOST ?? '127.0.0.1',
  publicUrl: required('PUBLIC_URL'),
  appRedirectUrl: process.env.APP_REDIRECT_URL ?? 'duty://auth',
  // Destino del login iniciado desde la versión web (un deep link no se puede seguir en el navegador).
  webRedirectUrl: process.env.WEB_REDIRECT_URL ?? 'http://localhost:3010/auth',
  // Opcionales al arrancar: sin ellos el login responde 503 en vez de impedir levantar el servidor.
  hevyClientId: process.env.HEVY_CLIENT_ID ?? '',
  hevyClientSecret: process.env.HEVY_CLIENT_SECRET ?? '',
  // 32 bytes en hex (64 caracteres).
  tokenEncKey: Buffer.from(required('TOKEN_ENC_KEY'), 'hex'),
  // Orígenes web autorizados a llamar a la API (separados por coma). La app nativa no usa CORS.
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3010').split(',').map((o) => o.trim()),
  jwtSecret: required('JWT_SECRET'),
};

if (env.tokenEncKey.length !== 32) throw new Error('TOKEN_ENC_KEY debe ser 32 bytes en hex');
