import { buildApp } from './app';
import { purgeDisconnected } from './auth/hevy';
import { env } from './env';

const app = await buildApp();
await app.listen({ port: env.port, host: env.host });

setInterval(() => purgeDisconnected().catch((err) => app.log.error(err)), 3600_000);
