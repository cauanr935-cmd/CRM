# STACK (versões instaladas na T0.1)

- Node v24.15.0
- pnpm 12.29.0
- @dnd-kit/core 6.3.1
- @dnd-kit/sortable 10.0.0
- @dnd-kit/utilities 3.2.2
- @hookform/resolvers 7.0.14
- @prisma/adapter-pg 7.10.1
- @prisma/client 7.10.1
- bcryptjs 3.0.3
- class-variance-authority 0.7.1
- clsx 2.1.1
- dotenv 18.0.10
- lucide-react 1.91.0
- Next 16.5.1
- next-auth 5.0.0-beta.32
- pg 8.23.1
- react 19.3.1
- react-dom 19.3.1
- react-hook-form 7.93.0
- recharts 3.11.3
- server-only 0.0.1
- tailwind-merge 3.7.3
- zod 4.6.7
- @axe-core/playwright 4.14.1
- Playwright 1.66.0
- @tailwindcss/turbopack 4.3.3
- @types/node 20.19.43
- @types/pg 8.23.1
- @types/react 19.3.3
- @types/react-dom 19.3.0
- @vitest/coverage-v8 5.1.2
- eslint 9.39.5
- eslint-config-next 16.5.1
- fast-check 4.11.0
- prettier 3.10.2
- Prisma 7.10.1
- tailwindcss 4.3.3
- tsx 4.23.15
- typescript 5.9.3
- Vitest 5.1.2

Notas: Prisma 7 (a 8 ainda é RC): a URL do banco vai em `prisma.config.ts`, o client usa `@prisma/adapter-pg`.
Auth.js é o `next-auth@5` (beta). ESLint fixado na 9 por compatibilidade com `eslint-config-next`.
Porta 5432 ocupada nesta máquina: o banco usa `DB_PORT` (padrão 5433) e o de teste 5434.
