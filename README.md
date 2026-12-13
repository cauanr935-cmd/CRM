# Pipeline 3C

CRM de pipeline de vendas com 6 fases, Pipeline Bruto x Balanceado, alertas de saúde do funil, meta reversa e
importação/exportação CSV. Guia de uso: [docs/MANUAL.md](docs/MANUAL.md). Regras de negócio: [SPEC.md](SPEC.md).

## Pré-requisitos

- Node.js 22.12+ ou 24 (versão usada: 24.15)
- pnpm 12.29.0 (`npm install -g pnpm@12.29.0`)
- Docker com Docker Compose, em execução
- `openssl`
- Portas livres: **3000** (app), **5433** (banco de desenvolvimento) e **5434** (banco de teste)

## Primeira execução

Clone ou copie o projeto e, na raiz dele:

```bash
pnpm install --frozen-lockfile
cp .env.example .env      # só na primeira vez: sobrescreve um .env existente
openssl rand -base64 32
```

No `.env`, preencha a linha `AUTH_SECRET=""`, que já existe, com a saída do último comando. Sem esse valor o app
não inicia. A linha `AUTH_URL` já vem certa para o uso local:

```
AUTH_SECRET="valor-gerado"
AUTH_URL="http://localhost:3000"
```

`AUTH_URL` é o endereço pelo qual você abre o app. Não versione o `.env`.

```bash
docker compose up -d --wait db db_test   # sobe os dois Postgres e espera ficarem prontos
pnpm db:migrate                          # cria as tabelas
pnpm db:seed                             # carrega os dados de demonstração
pnpm dev
```

Abra <http://localhost:3000> e entre com `ana@demo.local` / `demo1234`. O login abre o Pipeline, com Bruto
R$ 640.000,00 e Balanceado R$ 353.000,00.

Os containers têm nome fixo (`pipeline3c`): duas cópias do projeto na mesma máquina usam o mesmo banco, e
`pnpm db:seed` em uma restaura os dados de demonstração vistos pela outra.

## Usuários de demonstração

| Nome | E-mail | Papel |
|---|---|---|
| Ana | `ana@demo.local` | Vendedora |
| Bruno | `bruno@demo.local` | Vendedor |
| Gestor Demo | `gestor@demo.local` | Gestor |

A senha de todos é o valor de `SEED_PASSWORD` no `.env` (padrão `demo1234`). São contas só para desenvolvimento;
o seed se recusa a rodar com `NODE_ENV=production`.

Rodar `pnpm db:seed` de novo restaura os registros de demonstração (edições neles são sobrescritas, inclusive
a senha) sem apagar o que você criou.

## Portas

- **App em outra porta:** `pnpm dev --port 3001` e ajuste `AUTH_URL` no `.env`.
- **5433 ocupada:** mude `DB_PORT` **e** a porta dentro de `DATABASE_URL` no `.env`.
- **5434** é fixa em `docker-compose.yml`.

## Testes

```bash
pnpm lint
pnpm typecheck
pnpm test          # unidade e contrato; não usa banco
```

**Integração** (usa o `db_test`, cujas tabelas são **esvaziadas**):

```bash
docker compose up -d --wait db_test
DATABASE_URL="postgresql://crm:crm@localhost:5434/crm_test" pnpm db:migrate
pnpm test:int
```

O `db_test` guarda os dados em memória: depois de reiniciar o container, migre de novo.

**Ponta a ponta** (Playwright):

```bash
pnpm exec playwright install chromium    # uma vez; baixa o navegador
docker compose up -d --wait db_test
pnpm test:e2e
```

O comando faz o build do app, sobe na porta 3100 (mude com `E2E_PORT`) e **recria** o banco de
`DATABASE_URL_TEST`, cujo nome precisa terminar em `_test`. O banco de desenvolvimento não é tocado.

**Gate** (tudo o que foi citado acima, mais build e cobertura do domínio, até a etapa informada):

```bash
bash scripts/gate.sh 5
```

O resumo fica em `docs/gates/G5-auto.txt`. Antes dele, instale o Chromium como no teste de ponta a ponta.
`pnpm pendencias` confere as pendências que dependem de uma pessoa (ver [PENDENCIAS.md](PENDENCIAS.md)).

## Parar

```bash
docker compose stop
```

Os dados de desenvolvimento ficam no volume do Docker. `docker compose down -v` os **apaga**.

## Antes de expor na internet

Este roteiro é para uso local, e as senhas de demonstração são públicas. O login limita as tentativas erradas
(10 por e-mail e 30 por IP a cada 15 minutos, em memória), mas o limite por IP só é confiável atrás de um proxy
reverso, que também deve fornecer HSTS. Detalhes em [docs/SEGURANCA.md](docs/SEGURANCA.md).
