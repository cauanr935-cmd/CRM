import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tests/pendencias/**/*.test.ts'], testTimeout: 30_000 } });
