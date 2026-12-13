# CLAUDE.md — CRM Pipeline 3C

## O que é este projeto
CRM de pipeline de vendas baseado no método 3C's. As regras de negócio estão em SPEC.md §3
(IDs RN-xx). Na dúvida, SPEC.md vence; se SPEC.md não cobrir, siga o "Protocolo de falha".

## Regras de ouro
1. Fases e % vêm SÓ de `src/domain/fases.ts`:
   Prospecção 0 · Reunião 10 · Proposta 25 · Negociação 50 · Neg. Avançada 75 · Fechamento 90.
2. Dinheiro é inteiro em centavos. Nunca use float para dinheiro. Todo cálculo de Bruto,
   Balanceado, forecast e meta reversa mora em `src/domain/` (puro, testado). Server e UI só chamam.
3. Bruto = soma das ABERTAS. Balanceado = soma de round(valor × % / 100) das ABERTAS.
4. Teste dourado: dataset do livro → Bruto 64000000, Balanceado 35300000, diferença 44.84.
   Se esse teste quebrar, PARE e corrija antes de qualquer outra coisa.
5. Vendedor vê só o que é dele; recurso de outro dono → 404.
6. Textos da UI em pt-BR, com redação própria. Não copie trechos do livro.
7. Contratos (`prisma/schema.prisma`, `src/contracts/*`, `src/domain/fases.ts`, `src/domain/tipos.ts`)
   estão congelados após G0. Mudança só pelo processo SPEC.md §8.5.

## Comandos
pnpm dev · pnpm lint · pnpm typecheck · pnpm test · pnpm test:int · pnpm test:e2e
pnpm db:up · pnpm db:migrate · pnpm db:seed · bash scripts/gate.sh <N> [--parcial]

## Fluxo de tarefa (agente)
1. Leia SPEC.md §9 na sua tarefa Tx.y: Dep, Posse, Tarefa, Critérios.
2. Confirme que as dependências estão integradas (docs/STATUS.md). Se não estiverem, pare.
3. Trabalhe no branch `task/Tx.y`. Toque só nos arquivos da sua Posse.
4. Escreva os testes dos critérios ANTES ou JUNTO com o código.
5. Rode cada critério com o comando indicado e registre o resultado.
6. Rode `bash scripts/check-ownership.sh Tx.y "<posse>"`.
7. Entregue o relatório no formato SPEC.md §7.4. Não marque APROVADA com critério ❌.

## Gates
- A etapa N+1 só começa com o gate N 100% ✅ em docs/gates/G<N>.md.
- O orquestrador REEXECUTA as verificações; o relato do agente não basta.
- O gate também roda os testes das etapas anteriores (regressão).

## Protocolo de falha
- A) Bug → corrigir, máx. 3 ciclos por critério.
- B) Instável/ambiente → rodar de novo 1 vez; persistiu → A ou C.
- C) Dependência humana → registrar PEND 🔴 em PENDENCIAS.md com "Como resolver" passo a passo;
  bloquear só o que depende dela; seguir com o resto.
- D) Lacuna da spec → registrar PEND 🟡 com opções + padrão; aplicar o padrão e seguir.
  Exceção: se mexer em fórmula de dinheiro, segurança, algo irreversível ou legal → vira 🔴.
- E) Contrato errado → parar e pedir mudança de contrato ao orquestrador.
- Ao iniciar cada etapa, o orquestrador lê PENDENCIAS.md e aplica as respostas humanas.

## Estado
Progresso: docs/STATUS.md · Pendências: PENDENCIAS.md · Gates: docs/gates/

## Orquestração multiagente (SPEC.md §7)
- Orquestrador = sessão principal. Dispara as tarefas de cada onda em paralelo (máx. 5), integra na `main`
  em ordem numérica, reexecuta os critérios, atualiza docs/STATUS.md e PENDENCIAS.md.
- Ondas: 0A T0.1 → 0B T0.2–T0.7 → G0 → 1A T1.1–T1.6 → G1 → 2A T2.1,T2.4 → 2B T2.2,T2.3 → 2C T2.5 → G2
  → 3A T3.1–T3.5 → 3B T3.6,T3.7 → G3 → 4A T4.1 → 4B T4.2–T4.6 → 4C T4.7,T4.8 → G4 → 5A T5.1–T5.4 → G5.
- Parar no G5 (MVP) e entregar resumo ao humano antes da Etapa 6.
- Cada agente: worktree próprio, branch `task/Tx.y`, só os arquivos da Posse, commit no branch,
  relatório no formato §7.4. Agente não faz merge, não instala dependência, não apaga nada fora da posse.
- Dependência nova: pedir ao orquestrador no relatório.

## Ambiente desta máquina
- Portas: 5432 está ocupada. Banco `db` em DB_PORT=5433, `db_test` em 5434.
- Há containers de outros projetos rodando (supabase, n8n, evolution, portainer): NÃO pare, remova
  nem faça prune de nada que não seja deste projeto (nome de projeto compose: `pipeline3c`).
- Disco quase cheio (~3 GB livres): sem downloads grandes; apague `.next` e worktrees ao terminar.
- Next 16: o antigo `middleware.ts` agora é `src/proxy.ts`. Leia `node_modules/next/dist/docs/` na dúvida.
- Prisma 7: URL do banco em `prisma.config.ts`; client com `@prisma/adapter-pg`. Ver docs/STACK.md.
- Em worktree novo: `pnpm install --frozen-lockfile` antes de começar.
- Pendências humanas verificáveis: `pnpm pendencias`.
