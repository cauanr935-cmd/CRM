/**
 * Testes sem banco: unidade (src), contrato (tests/contract) e scripts (scripts/__tests__).
 * Os thresholds de cobertura do domínio só valem a partir da Etapa 1 e fora do gate parcial
 * (o gate.sh informa isso pelas variáveis ETAPA e GATE_PARCIAL).
 */
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const exigeCobertura = Number(process.env.ETAPA ?? 0) >= 1 && process.env.GATE_PARCIAL !== '1';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Fora do bundler do Next, `server-only` lança erro ao ser importado.
      'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)),
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/contract/**/*.test.ts', 'scripts/__tests__/**/*.test.ts'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['src/domain/**/*.ts'],
      exclude: ['src/domain/**/*.test.ts'],
      reporter: ['text', 'json-summary'],
      thresholds: exigeCobertura ? { lines: 95, branches: 95 } : undefined,
    },
  },
});
