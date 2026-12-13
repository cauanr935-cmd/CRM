#!/usr/bin/env bash
# Confere as pastas da SPEC §6.1
cd "$(dirname "$0")/.." || exit 1
falta=0
for d in docs docs/gates fixtures prisma prisma/migrations scripts src/domain src/contracts src/server src/server/auth \
  src/server/repositories src/server/services "src/app/(auth)/login" "src/app/(app)" src/app/api src/features \
  src/components/ui tests/integration tests/e2e; do
  [ -d "$d" ] || { echo "faltando: $d"; falta=1; }
done
exit $falta
