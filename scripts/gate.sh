#!/usr/bin/env bash
# Verificações automáticas de um gate (SPEC §8.2).
# Uso: bash scripts/gate.sh <N> [--parcial]
#
# Convenção de testes (etapas <= N): roda tudo o que já existe, habilitando por etapa
#   N >= 0  estrutura, lint, typecheck, vitest (src, tests/contract, scripts/__tests__)
#   N >= 1  cobertura do domínio >= 95% (desligada com --parcial)
#   N >= 2  tests/integration no db_test
#   N >= 3  tests/perf (não bloqueia: AC-3.4-d)
#   N >= 4  Playwright (tests/e2e); o banco de DATABASE_URL_TEST é recriado, migrado e semeado
# tests/pendencias fica fora do gate (pnpm pendencias).
# --parcial: usado entre integrações de uma etapa; não exige cobertura.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

uso() { echo "uso: bash scripts/gate.sh <N de 0 a 8> [--parcial]" >&2; exit 2; }

N=""
PARCIAL=0
for arg in "$@"; do
  case "$arg" in
    --parcial) PARCIAL=1 ;;
    [0-8]) [ -z "$N" ] || uso; N="$arg" ;;
    *) uso ;;
  esac
done
[ -n "$N" ] || uso

# O que veio do ambiente (ex.: banco e porta próprios de um agente) vale mais que o .env.
EXTERNAS="$(export -p | grep -E ' (DATABASE_URL|DATABASE_URL_TEST|E2E_PORT)=')"
if [ -f .env ]; then set -a; . ./.env; set +a; fi
eval "$EXTERNAS"
export DATABASE_URL="${DATABASE_URL:-postgresql://crm:crm@localhost:${DB_PORT:-5433}/crm}"
export DATABASE_URL_TEST="${DATABASE_URL_TEST:-postgresql://crm:crm@localhost:5434/crm_test}"
export ETAPA="$N" GATE_PARCIAL="$PARCIAL" NO_COLOR=1 FORCE_COLOR=0

SAIDA="docs/gates/G${N}-auto.txt"
mkdir -p docs/gates
LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT
FALHAS=0

{
  echo "Gate G${N} (automático)$([ "$PARCIAL" = 1 ] && echo ' - PARCIAL')"
  echo "Data: $(date -Iseconds)"
  echo "Commit: $(git rev-parse --short HEAD 2>/dev/null || echo '?') ($(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?'))"
  [ -z "$(git status --porcelain -- . ':!docs/gates/G*-auto.txt' 2>/dev/null)" ] || echo "Aviso: há alterações não commitadas"
  echo
} >"$SAIDA"

registrar() { echo "$*" | tee -a "$SAIDA"; }

# passo [--nao-bloqueia] <nome> <comando...>
passo() {
  local bloqueia=1
  if [ "$1" = "--nao-bloqueia" ]; then bloqueia=0; shift; fi
  local nome="$1"; shift
  echo; echo "== $nome: $*"
  "$@" 2>&1 | tee "$LOG"
  local rc=${PIPESTATUS[0]}
  if [ "$rc" -eq 0 ]; then
    registrar "✅ $nome"
  elif [ "$bloqueia" = 1 ]; then
    registrar "❌ $nome (exit $rc)"
    FALHAS=$((FALHAS + 1))
  else
    registrar "⚠️  $nome (exit $rc, não bloqueante)"
  fi
  # contagem de testes (vitest e playwright), para o orquestrador ver o que de fato rodou
  grep -E '^ *(Test Files|Tests) |No test files found|^ *[0-9]+ (passed|failed|skipped|flaky)' "$LOG" |
    sed 's/^ */    /' >>"$SAIDA"
  if [ "$rc" -ne 0 ]; then tail -n 40 "$LOG" | sed 's/^/    | /' >>"$SAIDA"; fi
  return "$rc"
}

tem_arquivo() { [ -d "$1" ] && [ -n "$(find "$1" -type f -name "$2" -print -quit)" ]; }

migrar_teste() {
  if tem_arquivo prisma/migrations 'migration.sql'; then
    DATABASE_URL="$DATABASE_URL_TEST" pnpm exec prisma migrate deploy
  else
    echo "sem migrações ainda"
  fi
}

# O global setup do Playwright recria, migra e semeia só o banco de DATABASE_URL_TEST; o container
# não é recriado, para não derrubar os bancos de outras execuções em paralelo.
preparar_e2e() { docker compose up -d --wait db_test; }

passo "estrutura de pastas" bash scripts/check-structure.sh
if [ -f prisma/schema.prisma ]; then passo "prisma generate" pnpm exec prisma generate; fi
passo "lint" pnpm lint
passo "typecheck" pnpm typecheck
passo "build" pnpm build

if [ "$N" -ge 1 ] && [ "$PARCIAL" = 0 ]; then
  passo "testes de unidade e contrato, cobertura do domínio >= 95%" pnpm exec vitest run --coverage
else
  passo "testes de unidade e contrato" pnpm exec vitest run
fi

if [ "$N" -ge 2 ]; then
  if passo "banco de teste" docker compose up -d --wait db_test && passo "migrações no db_test" migrar_teste; then
    passo "testes de integração" pnpm exec vitest run -c vitest.integration.config.ts tests/integration/
    if [ "$N" -ge 3 ] && tem_arquivo tests/perf '*.test.ts'; then
      passo --nao-bloqueia "testes de desempenho" pnpm exec vitest run -c vitest.integration.config.ts tests/perf/
    fi
  fi
fi

if [ "$N" -ge 4 ]; then
  if tem_arquivo tests/e2e '*.spec.ts'; then
    passo "preparação do banco para E2E" preparar_e2e && passo "testes E2E" pnpm exec playwright test
  else
    registrar "➖ E2E: nenhum spec em tests/e2e"
  fi
fi

echo
if [ "$FALHAS" -eq 0 ]; then
  registrar "RESULTADO: APROVADO"
  exit 0
fi
registrar "RESULTADO: REPROVADO ($FALHAS passo(s) com falha)"
exit 1
