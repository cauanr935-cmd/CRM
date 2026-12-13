/**
 * Apoio aos testes com banco (vitest.integration.config.ts carrega este arquivo antes de cada suíte).
 *
 * Uso numa suíte:
 *   import { db } from '@/server/db';
 *   import { semear } from '../../prisma/seed';   // só se precisar dos dados de demonstração
 *   import { zerarBanco } from './setup';
 *   beforeAll(async () => { await zerarBanco(); await semear(db); });
 *
 * As suítes rodam uma de cada vez (fileParallelism: false) e o banco é compartilhado: quem depende
 * do conteúdo deve zerar no começo. O db_test precisa estar de pé e migrado:
 *   docker compose up -d --wait db_test
 *   DATABASE_URL="$DATABASE_URL_TEST" pnpm db:migrate
 */
import { db } from '@/server/db';

/** Só o banco com nome terminado em `_test` pode ser apagado. */
function ehBancoDeTeste(nome: string): boolean {
  return nome.endsWith('_test');
}

function exigirUrlDeTeste(): void {
  const url = process.env.DATABASE_URL;
  const nome = url ? new URL(url).pathname.slice(1) : '';
  if (!ehBancoDeTeste(nome)) {
    // A mensagem não inclui a URL, que tem a senha do banco.
    throw new Error(
      `Testes de integração recusados: DATABASE_URL aponta para "${nome}", que não é um banco de teste.`,
    );
  }
}

exigirUrlDeTeste();

/** Apaga todas as linhas de todas as tabelas do banco de teste (mantém o schema e as migrações). */
export async function zerarBanco(): Promise<void> {
  exigirUrlDeTeste();
  // Confere o banco realmente conectado, não só a variável de ambiente.
  const [{ nome }] = await db.$queryRaw<Array<{ nome: string }>>`SELECT current_database()::text AS nome`;
  if (!ehBancoDeTeste(nome)) {
    throw new Error(`zerarBanco recusado: conectado a "${nome}", que não é um banco de teste.`);
  }
  const tabelas = await db.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename::text AS tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tabelas.length === 0) {
    throw new Error('db_test sem tabelas. Rode: DATABASE_URL="$DATABASE_URL_TEST" pnpm db:migrate');
  }
  const lista = tabelas.map((t) => `"public"."${t.tablename}"`).join(', ');
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${lista} RESTART IDENTITY CASCADE`);
}
