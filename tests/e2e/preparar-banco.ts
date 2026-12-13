/**
 * Prepara o banco do E2E (roda com tsx, fora do transpilador do Playwright):
 *   sem argumento    apaga e recria o banco de DATABASE_URL_TEST, migra e roda o seed
 *   --so-dados       esvazia as tabelas e roda o seed (rápido; é o que `ressemear()` usa)
 * Só mexe no banco indicado, então execuções paralelas com bancos diferentes não se atrapalham.
 */
import { execFileSync } from 'node:child_process';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { Client } from 'pg';
import { semear } from '../../prisma/seed';
import { PrismaClient } from '../../src/generated/prisma/client';
import { urlBancoE2E } from './banco';

config({ quiet: true });

async function recriar(url: string): Promise<void> {
  const administracao = new URL(url);
  const nome = administracao.pathname.slice(1);
  administracao.pathname = '/postgres';
  const cliente = new Client({ connectionString: administracao.toString() });
  await cliente.connect().catch((erro: Error) => {
    throw new Error(`Banco de teste fora do ar (${erro.message}). Rode: docker compose up -d --wait db_test`);
  });
  try {
    await cliente.query(`DROP DATABASE IF EXISTS "${nome}" WITH (FORCE)`);
    await cliente.query(`CREATE DATABASE "${nome}"`);
  } finally {
    await cliente.end();
  }
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}

async function principal(): Promise<void> {
  const url = urlBancoE2E();
  const soDados = process.argv.includes('--so-dados');
  if (!soDados) await recriar(url);

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    if (soDados) {
      const tabelas = await prisma.$queryRaw<Array<{ tablename: string }>>`
        SELECT tablename::text AS tablename FROM pg_tables
        WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
      const lista = tabelas.map((t) => `"public"."${t.tablename}"`).join(', ');
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${lista} RESTART IDENTITY CASCADE`);
    }
    await semear(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

principal().catch((erro) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
