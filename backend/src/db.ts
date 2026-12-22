import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

// Los tests borran cuentas: nunca deben correr contra la base real.
if (process.env.NODE_ENV === 'test' && !new URL(process.env.DATABASE_URL!).pathname.endsWith('_test')) {
  throw new Error('Los tests necesitan la base de pruebas: usar npm test');
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });

export const prisma = new PrismaClient({ adapter });
