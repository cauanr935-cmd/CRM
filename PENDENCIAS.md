# PENDÊNCIAS

Como responder: escreva sua resposta logo abaixo da entrada, por exemplo "PEND-H01: Resolvido"
ou "D05: B". O orquestrador lê este arquivo no início de cada etapa.

Legenda: 🔴 bloqueia alguma tarefa · 🟡 decisão assumida (o trabalho seguiu com o padrão) · ✅ resolvida

## 🔴 Abertas — precisam de você

### PEND-H01 · ✅ Resolvida (AC-0.3-b passou em 2026-12-13) · era dependência humana · Docker e Postgres locais
- Bloqueia: T2.1 em diante (banco). A Etapa 1 segue sem banco.
- Como resolver: 1) instale o Docker Desktop; 2) abra-o e espere "running";
  3) na raiz do projeto rode `docker compose up -d db`; 4) escreva "PEND-H01: Resolvido".
- Status: ABERTA (fecha sozinha se AC-0.3-b passar)

### PEND-H02 · ✅ Resolvida para uso local · era dependência humana · Segredo de autenticação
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

### PEND-002 · 🟡 LACUNA · Numeração de linhas na importação CSV
- **Etapa / tarefa:** E3 / T3.6 e E4 / T4.3 · **Padrão assumido:** o cabeçalho é a linha 1.
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-003 · 🟡 LACUNA (permissão — CONFIRA) · Quem cria, edita e exclui contatos
- **Etapa / tarefa:** E2 / T2.3, E3 / T3.2 · **Contexto:** `Contato` não tem criador no schema e a RN-31 só fala em "editáveis".
- **Opções:** A) só o criador da empresa ou um gestor · B) qualquer vendedor pode criar
- **Padrão assumido:** A (o mais restritivo). Pela SPEC §8.3, decisão de permissão deveria ser 🔴; como o padrão
  só restringe, o trabalho segue. **Para mudar:** escreva "PEND-003: B".
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-004 · 🟡 LACUNA · Escolhas do contrato de API (T0.6) além da tabela 6.4
- Listagem de oportunidades sem paginação e com totais das ABERTAS; `GET /api/empresas/:id` traz oportunidades e
  totais; dashboard traz `porVendedor` para o gestor no modo time; PATCH aceita `ownerId` só para gestor;
  DELETE responde 204; upload CSV no campo `arquivo` (máx. 5 MB).
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-005 · 🟡 LACUNA · Alertas em casos de borda (T1.4)
- Empate de 50% entre duas fases gera um único "funil concentrado". Funil sem nenhuma oportunidade aberta dispara
  "topo vazio" e "nada maduro" (leitura literal de RN-21/22).
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-006 · 🟡 LACUNA · Taxas históricas (RN-18, T1.3)
- "Chegou a X" considera qualquer passagem pela fase X ou além na janela; reaberta não conta como ganha; o mínimo de
  10 oportunidades é global; taxa de 0% vira 1% (a RN-15 não aceita 0), o que pode gerar metas muito altas.
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-007 · 🟡 LACUNA · Distribuições e forecast (T1.2)
- `pctDoBruto` sem arredondamento; cobertura `null` também quando a meta é 0.
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-008 · 🟡 LACUNA · Sessão e limite de tentativas de login (T2.4)
- Sessão JWT de 12 h, revalidada no banco a cada chamada. **Não há limite de tentativas de login**: resolver antes
  de expor o app na internet (Etapa 8).
- **Atualização (T5.3):** limite de falhas implementado; restam as ressalvas de docs/SEGURANCA.md.
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-009 · 🟡 LACUNA · Comportamentos definidos na persistência (T2.2/T2.3)
- Excluir empresa apaga os contatos e zera `indicadaPorEmpresaId` que apontava para ela. Vendedor define a própria meta.
  Mover para a mesma fase não faz nada. Editar não conta como interação (RN-27); registrar atividade conta.
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-010 · 🟡 LACUNA · Importação e exportação CSV (T2.5) — CONFIRA
- Exportação sem filtro de status traz só as ABERTAS (a planilha não tem coluna de status).
- Na importação: título = nome da empresa, dono = quem importa; **importar o mesmo arquivo duas vezes duplica** e uma
  falha de banco no meio deixa as linhas anteriores gravadas. Células começando com `= + - @` ganham `'` (anti-fórmula).
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-011 · 🟡 LACUNA · `/time` para vendedor responde 200 com a página 404
- O conteúdo é o da 404 e nenhum dado aparece; o status é 200 porque o layout já começou o streaming.
- **Status:** ASSUMIDA · aberta em 2026-12-13

### PEND-012 · 🟡 Teste intermitente no arraste do kanban (AC-4.2-c)
- Falhou 2 vezes na suíte completa durante o desenvolvimento; não se reproduziu depois. Se voltar:
  `pnpm test:e2e` e `pnpm exec playwright show-trace test-results/<pasta>/trace.zip`.
- **Status:** ABERTA, não bloqueante · aberta em 2026-12-13
