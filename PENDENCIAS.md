# PENDÊNCIAS

Como responder: escreva sua resposta logo abaixo da entrada, por exemplo "PEND-H01: Resolvido"
ou "D05: B". O orquestrador lê este arquivo no início de cada etapa.

Legenda: 🔴 bloqueia alguma tarefa · 🟡 decisão assumida (o trabalho seguiu com o padrão) · ✅ resolvida

## 🔴 Abertas — precisam de você

### PEND-H01 · 🔴 Dependência humana · Docker e Postgres locais
- Bloqueia: T2.1 em diante (banco). A Etapa 1 segue sem banco.
- Como resolver: 1) instale o Docker Desktop; 2) abra-o e espere "running";
  3) na raiz do projeto rode `docker compose up -d db`; 4) escreva "PEND-H01: Resolvido".
- Status: ABERTA (fecha sozinha se AC-0.3-b passar)

### PEND-H02 · 🔴 Dependência humana · Segredo de autenticação
- Bloqueia: T2.4 em ambiente real (os testes usam um segredo fixo).
- Como resolver: rode `openssl rand -base64 32`, cole em `.env` como `AUTH_SECRET=...`.
  Não cole o valor aqui.
- Status: RESOLVIDA para desenvolvimento local em 2026-12-13: o orquestrador gerou um segredo aleatório no `.env`
  (não versionado). Troque-o em produção.

### PEND-H03 · 🔴 Dependência humana · Destino de deploy (só Etapa 8)
- Opções: A) Vercel + Neon (mais simples) · B) VPS com Docker (mais controle) · C) Só local
- Padrão: C até você decidir. Para A ou B, informe também como o agente obtém as credenciais
  (variáveis de ambiente na máquina; nunca neste arquivo).
- Status: ABERTA

### PEND-H04 · 🟡 Opcional · Planilha oficial do curso
- O livro cita um exercício (Empresas A a J) com Bruto R$ 1.280.000 e Balanceado R$ 602.500.
  Se você enviar a planilha, ela vira um segundo teste dourado (fixtures/livro-exercicio.json).
- Status: ABERTA, não bloqueante

## 🟡 Decisões assumidas (mude se quiser)
D01 Stack: Next.js + TS + Postgres + Prisma · alternativas: outra stack
D02 Usuários: Vendedor + Gestor, 1 organização · alternativas: usuário único; multi-tenant
D03 Hospedagem: local com Docker · alternativas: ver PEND-H03
D04 Ganha/Perdida como status separado da fase · alternativa: fases "Ganho 100%" e "Perdido 0%"
D05 Percentuais fixos do livro · alternativa: configuráveis pelo gestor
D06 Saúde: concentração ≥ 50% (mín. 4 abertas), parada ≥ 14 dias · alternativa: outros limites
D07 "Proposta ativa" = fase ≥ Proposta · alternativa: só fase = Proposta
D08 Forecast do mês = Realizado + Ponderado do mês · alternativa: só Ponderado
D09 Pular fases: permitido com confirmação · alternativa: bloquear
D10 Marca: nome neutro "Pipeline 3C", sem logotipo ou textos da Rise · alternativa: licenciar a marca
D11 Moeda BRL e fuso America/Sao_Paulo fixos · alternativa: multimoeda
D12 Exclusão lógica de oportunidades · alternativa: exclusão física

## ✅ Resolvidas
PEND-H02 (ambiente local): segredo gerado no `.env`, ver a entrada acima.

## 🟡 Lacunas encontradas na execução
### PEND-001 · 🟡 LACUNA · Versões que diferem do que a spec pressupõe
- **Etapa / tarefa:** E0 / T0.1
- **Padrão assumido:** Next 16 usa `src/proxy.ts` no lugar de `src/middleware.ts` (posse da T2.4); Prisma 7 usa
  `prisma.config.ts` (posse da T0.5) e adapter-pg; Auth.js é `next-auth@5` beta; DB na porta 5433.
- **Reversibilidade:** média · **Status:** ASSUMIDA · aberta em 2026-12-13
