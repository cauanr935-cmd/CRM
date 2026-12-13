#!/usr/bin/env bash
# Falha se o branch atual tocar arquivos fora da posse da tarefa (SPEC §7.2).
# Uso: bash scripts/check-ownership.sh <Tx.y> "<posse>" [mais itens...]
#
# A posse é uma lista separada por vírgula, espaço ou quebra de linha. Cada item pode ser:
#   arquivo exato · pasta (termina em / ou /**) · * (um nível) · ** (vários níveis) · {a,b}
# Colchetes e parênteses são literais (rotas do Next: [id], (app)).
#
# Considera os commits desde a base (BASE_REF, padrão main) e as mudanças ainda não commitadas.
# Os resumos gerados pelo gate (docs/gates/G<N>-auto.txt) são sempre permitidos.
# Saída: 0 dentro da posse · 1 fora da posse · 2 erro de uso ou de git.
set -uo pipefail

uso() { echo "uso: bash scripts/check-ownership.sh <Tx.y> \"<posse>\"" >&2; exit 2; }
[ $# -ge 2 ] || uso
tarefa="$1"; shift
lista="$*"

raiz="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "não é um repositório git" >&2; exit 2; }
cd "$raiz" || exit 2
base_ref="${BASE_REF:-main}"
base="$(git merge-base "$base_ref" HEAD 2>/dev/null)" || { echo "base não encontrada: $base_ref" >&2; exit 2; }

# Separa a lista sem quebrar as vírgulas de dentro de {a,b}.
padroes=()
item=""
nivel=0
for ((i = 0; i < ${#lista}; i++)); do
  c="${lista:i:1}"
  case "$c" in
    '{') nivel=$((nivel + 1)); item+="$c" ;;
    '}') nivel=$((nivel - 1)); item+="$c" ;;
    '`') ;;
    ',' | ' ' | $'\n' | $'\t')
      if [ "$nivel" -gt 0 ]; then
        [ "$c" = ',' ] && item+="$c"
      else
        [ -n "$item" ] && padroes+=("$item")
        item=""
      fi
      ;;
    *) item+="$c" ;;
  esac
done
[ -n "$item" ] && padroes+=("$item")
[ ${#padroes[@]} -gt 0 ] || uso

para_regex() {
  local p="${1#./}" r="" c i nivel=0
  [[ "$p" == */ ]] && p="${p}**"
  for ((i = 0; i < ${#p}; i++)); do
    c="${p:i:1}"
    case "$c" in
      '*')
        if [ "${p:i+1:1}" = '*' ]; then
          i=$((i + 1))
          if [ "${p:i+1:1}" = '/' ]; then r+='(.*/)?'; i=$((i + 1)); else r+='.*'; fi
        else
          r+='[^/]*'
        fi
        ;;
      '{') r+='('; nivel=$((nivel + 1)) ;;
      '}') r+=')'; nivel=$((nivel - 1)) ;;
      ',') if [ "$nivel" -gt 0 ]; then r+='|'; else r+=','; fi ;;
      '.' | '+' | '?' | '(' | ')' | '[' | ']' | '^' | '$' | '|' | '\') r+="\\$c" ;;
      *) r+="$c" ;;
    esac
  done
  printf '^%s$' "$r"
}

regexes=()
for p in "${padroes[@]}"; do regexes+=("$(para_regex "$p")"); done

arquivos="$(mktemp)"
trap 'rm -f "$arquivos"' EXIT
# --no-renames: uma movimentação conta a origem e o destino.
{
  git diff --no-renames --name-only -z "$base" HEAD &&
    git diff --no-renames --name-only -z --cached &&
    git diff --no-renames --name-only -z &&
    git ls-files --others --exclude-standard -z
} >"$arquivos" || { echo "falha ao listar o diff" >&2; exit 2; }

fora=()
while IFS= read -r -d '' f; do
  [[ "$f" =~ ^docs/gates/G[0-8]-auto\.txt$ ]] && continue
  ok=0
  for r in "${regexes[@]}"; do
    if [[ "$f" =~ $r ]]; then ok=1; break; fi
  done
  [ "$ok" = 1 ] || fora+=("$f")
done < <(sort -zu "$arquivos")

if [ ${#fora[@]} -gt 0 ]; then
  echo "❌ $tarefa: arquivos fora da posse (base $base_ref):"
  printf '  %s\n' "${fora[@]}"
  exit 1
fi
echo "✅ $tarefa: diff dentro da posse (base $base_ref)"
