/**
 * E2E (Etapa 4 em diante). Sobe o app (build + start) em porta própria apontando para um banco de
 * teste, que o global setup recria, migra e semeia. Só é preciso o db_test de pé:
 *   docker compose up -d --wait db_test
 *
 * Em paralelo, cada execução (um worktree por agente) usa porta e banco próprios:
 *   E2E_PORT=3142 DATABASE_URL_TEST=postgresql://crm:crm@localhost:5434/crm_t42_test \
 *     pnpm test:e2e tests/e2e/kanban.spec.ts
 */
import { config } from 'dotenv';
import { defineConfig, devices } from '@playwright/test';
import { urlBancoE2E } from './tests/e2e/banco';

config({ quiet: true });

const porta = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${porta}`;

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  // Um worker só: os testes compartilham o mesmo banco.
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm build && pnpm start --port ${porta}`,
    url: `${baseURL}/login`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: {
      DATABASE_URL: urlBancoE2E(),
      AUTH_URL: baseURL,
      AUTH_TRUST_HOST: 'true',
      AUTH_SECRET: process.env.AUTH_SECRET || 'segredo-fixo-apenas-para-e2e-local-000000',
    },
  },
});
