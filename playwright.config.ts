/**
 * E2E (Etapa 4 em diante). Sobe o app em porta própria (E2E_PORT, padrão 3100) apontando para o db_test.
 * O gate.sh recria o db_test, migra e roda o seed antes da suíte.
 */
import { config } from 'dotenv';
import { defineConfig, devices } from '@playwright/test';

config({ quiet: true });

const porta = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${porta}`;
const urlTeste = process.env.DATABASE_URL_TEST || 'postgresql://crm:crm@localhost:5434/crm_test';

export default defineConfig({
  testDir: 'tests/e2e',
  // Um worker só: os testes compartilham o mesmo banco.
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm build && pnpm start --port ${porta}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 240_000,
    env: {
      DATABASE_URL: urlTeste,
      AUTH_URL: baseURL,
      AUTH_TRUST_HOST: 'true',
      AUTH_SECRET: process.env.AUTH_SECRET || 'segredo-fixo-apenas-para-e2e-local-000000',
    },
  },
});
