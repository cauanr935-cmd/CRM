import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// `validate` e `generate` não usam banco: sem DATABASE_URL o datasource fica de fora.
const url = process.env.DATABASE_URL;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  ...(url ? { datasource: { url } } : {}),
});
