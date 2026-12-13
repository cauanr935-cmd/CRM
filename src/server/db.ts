import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

// Sem DATABASE_URL, usa um host inválido: o `pg` cairia em localhost:5432, que pode ser o banco de outro projeto.
const connectionString = process.env.DATABASE_URL ?? 'postgresql://database-url-nao-definida.invalid/db';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;
