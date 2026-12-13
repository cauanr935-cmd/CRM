/**
 * Testes que usam o Postgres de teste (db_test): tests/integration e tests/perf.
 * DATABASE_URL é sempre trocada pela do banco de teste, para nunca tocar o banco de desenvolvimento.
 * Os arquivos rodam um de cada vez porque compartilham o mesmo banco.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config';

config({ quiet: true });

const urlTeste = process.env.DATABASE_URL_TEST || 'postgresql://crm:crm@localhost:5434/crm_test';
const setup = fileURLToPath(new URL('./tests/integration/setup.ts', import.meta.url));

const integracao = mergeConfig(
  base,
  defineConfig({
    test: {
    server: { deps: { inline: ['next-auth'] } },
      env: { DATABASE_URL: urlTeste, DATABASE_URL_TEST: urlTeste },
      setupFiles: existsSync(setup) ? [setup] : [],
      fileParallelism: false,
      testTimeout: 30_000,
      hookTimeout: 60_000,
    },
  }),
);

// mergeConfig concatena listas: o include precisa ser substituído, não somado.
integracao.test!.include = ['tests/integration/**/*.test.ts', 'tests/perf/**/*.test.ts'];

export default integracao;
