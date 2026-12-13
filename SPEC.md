# SPEC — CRM de Pipeline de Vendas (Método 3C's)

> **Para quem é este documento:** para o Claude Code (o orquestrador e os agentes paralelos) e para o humano dono do projeto.
> **Como usar:** coloque este arquivo na raiz de um repositório vazio com o nome `SPEC.md`, abra o Claude Code nessa pasta e use o *prompt de arranque* da seção 12.
> **Fonte do método:** livro *3C Sales System — Guia Prático* (Guto Resende / Rise | Business & Sales School), principalmente o Capítulo 2 (funil, pipeline bruto x balanceado e meta reversa), com os capítulos 3 a 12 como complementos.

---

## Sumário

1. Objetivo e escopo
2. Análise do método (o que o software precisa refletir)
3. Regras de negócio canônicas (fonte da verdade)
4. Decisões assumidas para lacunas do livro
5. Arquitetura e stack
6. Contratos congelados (modelo de dados, API, estrutura de pastas)
7. Modelo de execução multiagente
8. Protocolo de verificação, gates e falhas
9. Etapas de produção com tarefas, paralelismo e critérios de aceite
10. Conteúdo inicial do `CLAUDE.md`
11. Conteúdo inicial do `PENDENCIAS.md` e do `docs/STATUS.md`
12. Prompt de arranque para o Claude Code

---

## 1. Objetivo e escopo

Construir um CRM web, em pt-BR, para vendedores registrarem oportunidades e acompanharem o funil de 6 fases do método 3C's. O sistema calcula automaticamente:

- **Pipeline Bruto (estatístico):** soma do valor de todas as oportunidades abertas, em qualquer fase.
- **Pipeline Balanceado (ponderado):** soma de `valor × % de chance da fase` de cada oportunidade aberta. É o forecast.

O sistema também entrega as visões que o livro associa à planilha de pipeline: distribuição por fase, distribuição por mês de fechamento esperado, saúde do funil e a "meta reversa" (quantos prospects, reuniões, propostas e vendas são necessários para bater a meta).

### 1.1 Dentro do MVP (Etapas 0 a 5)

- Login com dois papéis: **Vendedor** (vê e edita só o que é seu) e **Gestor** (vê o time todo, define metas).
- Cadastro de empresas e contatos.
- Oportunidades: criar, editar, mover de fase (kanban com arrastar e soltar e lista estilo planilha), marcar como ganha ou perdida, reabrir.
- Histórico de mudanças de fase e registro de atividades (ligação, reunião, e-mail, WhatsApp, follow-up, nota) com **próxima ação datada**.
- Dashboard: Bruto x Balanceado, diferença %, por fase, por mês, realizado x meta, alertas de saúde.
- Calculadora de meta reversa, comparada ao volume real atual do funil.
- Importação e exportação CSV no formato da planilha do livro.

### 1.2 Pós-MVP (Etapas 6 a 8)

- Etapa 6: ferramentas do método 3C ligadas à oportunidade (checklist por fase, mapa de atores, proposta em 3 cenários, registro de objeções, indicações, contador de follow-ups).
- Etapa 7: Performance Book (diário de performance do Capítulo 12).
- Etapa 8: deploy em nuvem (depende de decisões e credenciais humanas).

### 1.3 Fora do escopo

Envio de e-mail/WhatsApp pelo sistema, integrações com outros CRMs, app mobile nativo, cobrança/assinatura, multiempresa (multi-tenant).

---

## 2. Análise do método (o que o software precisa refletir)

### 2.1 Visão geral do livro

O método 3C's organiza a venda consultiva em três movimentos: **Curiosidade** (despertar interesse e investigar o problema), **Clareza** (ligar o problema à solução) e **Compromisso** (levar ao fechamento sem pressão). O livro acompanha três ferramentas: a Planilha de Pipeline (Cap. 2), a Caixa de Ferramentas do Vendedor (Cap. 4) e o Performance Book (Cap. 12). **Este CRM substitui e amplia a Planilha de Pipeline.**

### 2.2 As 6 fases do funil e suas probabilidades (Cap. 2)

| Ordem | Fase | Chance de fechamento | Sinal de que a oportunidade está nesta fase | Momento 3C |
|---|---|---|---|---|
| 1 | Prospecção | **0%** | Ainda não houve contato significativo; o objetivo é marcar uma conversa | Curiosidade |
| 2 | Reunião | **10%** | Houve conversa; a necessidade está sendo investigada (Descoberta) | Curiosidade |
| 3 | Proposta | **25%** | O cliente recebeu uma proposta formal | Clareza |
| 4 | Negociação | **50%** | Interesse real; condições, prazos e escopo em discussão | Compromisso |
| 5 | Negociação Avançada | **75%** | Só faltam detalhes finais (orçamento, jurídico, alinhamento interno); o cliente fala "quando", não "se" | Compromisso |
| 6 | Fechamento | **90%** | Falta só formalizar/assinar | Compromisso |

### 2.3 Pipeline Bruto x Balanceado (Cap. 2)

- O **Bruto** mostra o volume total e é otimista; usado sozinho, engana.
- O **Balanceado** aplica a probabilidade da fase a cada oportunidade e mostra a previsão realista. O livro recomenda planejar pelo Balanceado e usar o Bruto como referência de volume.
- **Exemplo do livro (vira teste dourado, seção 3.6):** 6 empresas, Bruto R$ 640.000, Balanceado R$ 353.000, diferença de 44,84%.

### 2.4 Meta reversa (Cap. 2)

A partir da meta mensal, o livro calcula de trás para frente: vendas necessárias = meta ÷ ticket médio; propostas = vendas ÷ taxa proposta→venda; reuniões = propostas ÷ taxa reunião→proposta; prospects = reuniões ÷ taxa prospect→reunião. Exemplo: meta R$ 100.000, ticket R$ 25.000, taxas 25% / 50% / 30% → **4 vendas, 16 propostas, 32 reuniões, 107 prospects**. O livro também usa o pipeline para comparar o volume atual com o necessário (ex.: 5 propostas ativas contra 16 necessárias).

### 2.5 A planilha que o CRM substitui (Cap. 2)

- Aba Pipeline: Empresa, Valor (R$), Fase (lista suspensa com as 6 fases), Expectativa de Mês de Fechamento, % Chance (automático) e Pipeline Balanceado (automático). Campos calculados não são editáveis.
- Aba Dashboard: Bruto x Balanceado, distribuição por fase e distribuição por mês.
- **Pipeline saudável:** oportunidades distribuídas entre várias fases. Tudo em Prospecção significa que não há nada maduro para fechar no curto prazo; tudo em Negociação Avançada significa que o mês seguinte vai sofrer por falta de topo de funil.

### 2.6 Outros elementos do livro com impacto no software

| Capítulo | Conceito | Como entra no CRM |
|---|---|---|
| 2, 3 | Gestão do dia a dia: quem precisa de follow-up hoje, que proposta está parada há duas semanas | Alertas de oportunidade parada e lista de "próximas ações de hoje" |
| 3 | Canais Inbound e Outbound; indicação como melhor lead | Campo `origem` (Inbound, Outbound, Indicação) e "indicada por" |
| 3, 1 | 80% das vendas exigem de 5 a 12 follow-ups, mas a maioria dos vendedores desiste após 4 | Contador de follow-ups por oportunidade (Etapa 6) |
| 3 | Rotina diária de prospecção (1h a 1h30, 10 a 15 contatos) | Meta diária opcional no Performance Book (Etapa 7) |
| 4 | Reunião de Descoberta: 5 a 8 perguntas de contexto, problema e expertise | Checklist da fase Reunião (Etapa 6) |
| 5 | Vacinação / "Combinado": permissão para dizer não + compromisso com o próximo passo | Item obrigatório do checklist antes de sair de Reunião (Etapa 6) |
| 6 | Apresentação-Espelho e Verificação antes do preço | Checklist da fase Proposta (Etapa 6) |
| 7 | Proposta em 3 cenários (Mínimo, Intermediário, Máximo) | Registro de cenários na oportunidade (Etapa 6) |
| 8 | Objeções racionais x emocionais; framework de 4 passos | Registro de objeções (Etapa 6) |
| 9 | Regra de ouro: nunca sair de uma reunião sem a próxima agendada | **Alerta "sem próximo passo" no MVP** |
| 9 | Mapa de atores: Decisor, Usuário, Influenciador, Comprador | Campo `papel` do contato no MVP; mapa por oportunidade na Etapa 6 |
| 10 | Pedir indicações no fechamento | Lembrete ao marcar como Ganha e registro de indicações (Etapa 6) |
| 12 | Performance Book: objetivo, sistema mental %, sistema técnico %, o que fez, o que aprendeu, soluções encontradas/buscadas, o que fez de bom, meta final | Módulo Performance Book (Etapa 7) |

> **Nota de propriedade intelectual:** o software implementa as ideias do método (fases, percentuais, cálculos). Ele **não** deve copiar textos do livro nem usar a marca "Rise" ou "3C Sales System" sem autorização (ver PEND-D10).

---

## 3. Regras de negócio canônicas (fonte da verdade)

Toda regra tem um ID `RN-xx`. Testes e critérios de aceite citam esses IDs.

### 3.1 Fases

- **RN-01** As fases são exatamente estas, nesta ordem e com estas probabilidades. Elas ficam em uma única constante, `src/domain/fases.ts`:

| enum | rótulo UI | ordem | probabilidade (%) |
|---|---|---|---|
| `PROSPECCAO` | Prospecção | 1 | 0 |
| `REUNIAO` | Reunião | 2 | 10 |
| `PROPOSTA` | Proposta | 3 | 25 |
| `NEGOCIACAO` | Negociação | 4 | 50 |
| `NEG_AVANCADA` | Neg. Avançada | 5 | 75 |
| `FECHAMENTO` | Fechamento | 6 | 90 |

- **RN-02** A % de chance é **derivada da fase** e não pode ser editada pelo usuário (como as células cinzas da planilha).

### 3.2 Status

- **RN-03** Toda oportunidade tem um status: `ABERTA`, `GANHA` ou `PERDIDA`. Só oportunidades `ABERTA` entram no Bruto, no Balanceado, nas distribuições e nos alertas.
- **RN-04** `GANHA` exige `valorFechado` (padrão: o valor atual) e `fechadaEm` (padrão: agora). Ela soma no **Realizado** do mês de `fechadaEm`.
- **RN-05** `PERDIDA` exige `motivoPerda` (`PRECO`, `TIMING`, `CONCORRENTE`, `SEM_RESPOSTA`, `SEM_ORCAMENTO`, `SEM_FIT`, `OUTRO`). `OUTRO` exige um texto de detalhe.
- **RN-06** Reabrir uma oportunidade ganha ou perdida volta o status para `ABERTA`, mantém a fase anterior e limpa os campos de fechamento e de perda. Tudo fica registrado no histórico.

### 3.3 Dinheiro e cálculos

- **RN-07** Todo valor monetário é um **inteiro em centavos** (BigInt no banco, `number` no TypeScript, validado como `Number.isSafeInteger`). Proibido usar float para dinheiro.
- **RN-08** Ponderado de uma oportunidade = `Math.round(valorCentavos × probabilidade / 100)` (meio para cima). Ponderado total = soma dos ponderados individuais.
- **RN-09** Bruto = soma de `valorCentavos` das oportunidades `ABERTA`.
- **RN-10** Diferença % = `(Bruto − Balanceado) / Bruto × 100`, arredondada a 2 casas. Se Bruto = 0, a diferença é 0.
- **RN-11** Por fase: para cada uma das 6 fases (inclusive as vazias), a quantidade, o bruto, o ponderado e a % do bruto total.
- **RN-12** Por mês: agrupa por `mesExpectativa` (`YYYY-MM`) e calcula a quantidade, o bruto e o ponderado. Ordena do mês mais antigo para o mais novo. Meses no passado com oportunidades abertas aparecem marcados como `atrasado: true`.
- **RN-13** Realizado do mês = soma de `valorFechadoCentavos` das oportunidades `GANHA` cujo `fechadaEm` cai naquele mês (fuso `America/Sao_Paulo`).
- **RN-14** Forecast do mês = Realizado do mês + Ponderado das abertas com `mesExpectativa` igual àquele mês. Cobertura da meta = Forecast ÷ Meta × 100 (2 casas; `null` se não houver meta).

### 3.4 Meta reversa

- **RN-15** Entradas: meta (centavos), ticket médio (centavos), taxa proposta→venda, taxa reunião→proposta e taxa prospect→reunião, todas em **% inteiro de 1 a 100**. Padrões do livro: 25, 50 e 30.
- **RN-16** Saídas com arredondamento **para cima** e **aritmética inteira**, sem float:
  `vendas = ceil(meta / ticket)`; `propostas = ceil(vendas × 100 / taxaPropVenda)`; `reunioes = ceil(propostas × 100 / taxaReuProp)`; `prospects = ceil(reunioes × 100 / taxaProspReu)`.
  Implemente `ceilDiv(a, b) = Math.floor((a + b − 1) / b)` para inteiros positivos.
- **RN-17** Volume atual para comparação (só abertas): propostas ativas = fase ≥ `PROPOSTA`; reuniões ativas = fase ≥ `REUNIAO`; prospects ativos = todas as abertas. Lacuna em `fechamentos` = vendas necessárias − ganhas no mês (mínimo 0).
- **RN-18** Taxas históricas (opcional, preenchem a calculadora): calculadas pelo `HistoricoFase` dos últimos 180 dias. Taxa X→Y = oportunidades que chegaram a Y ou além (ou foram `GANHA`) ÷ oportunidades que chegaram a X. Para proposta→venda, o numerador é o de `GANHA`. Com menos de 10 oportunidades na base, use o padrão do livro e marque `fonte: "padrao_livro"`.

### 3.5 Saúde do funil (alertas)

| ID | Alerta | Condição (padrão; os limites ficam em `src/domain/config.ts`) | Severidade |
|---|---|---|---|
| **RN-20** | Funil concentrado | Com ≥ 4 abertas, uma única fase tem ≥ 50% da quantidade | aviso |
| **RN-21** | Topo vazio ("não está plantando") | 0 abertas em `PROSPECCAO` + `REUNIAO` | crítico |
| **RN-22** | Nada maduro | 0 abertas em fase ≥ `NEGOCIACAO` | aviso |
| **RN-23** | Oportunidade parada | Aberta e `ultimaInteracaoEm` há ≥ 14 dias | aviso (por oportunidade) |
| **RN-24** | Sem próximo passo (regra de ouro, Cap. 9) | Aberta, fase ≥ `REUNIAO` e `proximaAcaoEm` nula ou no passado | crítico (por oportunidade) |
| **RN-25** | Fechamento atrasado | Aberta e `mesExpectativa` < mês atual | aviso (por oportunidade) |
| **RN-26** | Meta descoberta | Há meta no mês e a cobertura (RN-14) está abaixo de 100% | aviso |

- **RN-27** `ultimaInteracaoEm` é atualizado ao criar a oportunidade, ao mudar de fase ou status e ao registrar uma atividade.

### 3.6 Transições

- **RN-28** Mover para qualquer fase (para frente ou para trás) é permitido. Pular mais de uma fase para frente exige confirmação na UI ("Pular fases é colher a fruta verde. Confirmar?") e fica registrado no histórico com `pulouFases: true`.
- **RN-29** Marcar como `GANHA` é permitido de qualquer fase. Fora de `FECHAMENTO`, a UI pede confirmação. Ao ganhar, a UI mostra o lembrete "Peça indicações agora" (Cap. 10).
- **RN-30** Toda mudança de fase ou status grava um `HistoricoFase` (de → para, usuário, data e hora).

### 3.7 Permissões

- **RN-31** O Vendedor só lê e escreve oportunidades, atividades e metas próprias (`ownerId = user.id`). Empresas e contatos são compartilhados para leitura por todos e editáveis pelo criador ou por um gestor.
- **RN-32** O Gestor lê tudo, filtra dashboard e pipeline por vendedor (ou "time inteiro"), define metas de qualquer vendedor e pode reatribuir o dono de uma oportunidade.
- **RN-33** Acesso a um recurso de outro dono retorna **404** (não 403), para não revelar que o recurso existe.

### 3.8 Teste dourado (golden dataset), do exemplo do Cap. 2

Arquivo `fixtures/livro-cap2.json`. Todas as oportunidades estão `ABERTA`.

| Empresa | Valor (R$) | Fase | Ponderado esperado (R$) |
|---|---|---|---|
| Empresa Alpha | 50.000 | PROSPECCAO | 0 |
| Empresa Beta | 80.000 | REUNIAO | 8.000 |
| Empresa Gama | 120.000 | NEGOCIACAO | 60.000 |
| Empresa Delta | 90.000 | NEGOCIACAO | 45.000 |
| Empresa Omega | 200.000 | NEG_AVANCADA | 150.000 |
| Empresa Prime | 100.000 | FECHAMENTO | 90.000 |
| **Total** | **640.000** | | **353.000** |

Valores esperados: Bruto = `64000000` centavos; Balanceado = `35300000` centavos; diferença = `44.84`.
Por fase (quantidade): PROSPECCAO 1, REUNIAO 1, PROPOSTA 0, NEGOCIACAO 2, NEG_AVANCADA 1, FECHAMENTO 1. Alertas de funil para esse conjunto: nenhum de RN-20 (a maior concentração é 2 de 6 = 33%), nenhum de RN-21 e nenhum de RN-22.

Meta reversa dourada (`fixtures/livro-meta-reversa.json`): meta `10000000`, ticket `2500000`, taxas 25/50/30 → `{ vendas: 4, propostas: 16, reunioes: 32, prospects: 107 }`.

---

## 4. Decisões assumidas para lacunas do livro

O livro não cobre tudo que um software precisa. As decisões abaixo **já estão aplicadas nesta spec** e entram no `PENDENCIAS.md` como "🟡 decisão assumida", para que o humano possa trocá-las.

| ID | Lacuna | Padrão assumido | Alternativas |
|---|---|---|---|
| D01 | Stack | Next.js (App Router) + TypeScript + PostgreSQL + Prisma | Outra stack definida pelo humano |
| D02 | Usuários | Multiusuário com Vendedor e Gestor, uma organização por instalação | Só um usuário; multi-tenant |
| D03 | Hospedagem | Local com Docker Compose, pronto para nuvem depois | Vercel + Neon; VPS; outro |
| D04 | Ganha/Perdida não existem no livro | Status separado da fase (RN-03 a RN-06) | Criar fases "Ganho 100%" e "Perdido 0%" |
| D05 | Percentuais editáveis? | Fixos no código, iguais aos do livro (RN-01) | Configuráveis pelo gestor numa tela |
| D06 | Limites de saúde | 50% de concentração, 14 dias parada, mínimo de 4 abertas | Outros limites |
| D07 | O que conta como "proposta ativa" | Fase ≥ Proposta (RN-17) | Só fase = Proposta |
| D08 | Forecast do mês | Realizado + Ponderado do mês (RN-14) | Só o Ponderado (como no livro) |
| D09 | Pular fases | Permitido, com confirmação e registro (RN-28) | Bloquear pulo de fases |
| D10 | Marca e nome | Nome neutro "Pipeline 3C" sem logotipo da Rise; nenhum texto do livro copiado | Licenciar a marca com a Rise |
| D11 | Moeda e fuso | BRL e `America/Sao_Paulo` fixos | Multimoeda |
| D12 | Exclusão | Exclusão lógica (`deletedAt`) para oportunidades | Exclusão física |

---

## 5. Arquitetura e stack

- **Runtime:** Node.js LTS atual, gerenciador **pnpm**.
- **App:** Next.js (versão estável atual) com App Router, TypeScript em `strict`.
- **UI:** Tailwind CSS + shadcn/ui; kanban com `@dnd-kit`; gráficos com Recharts; formulários com `react-hook-form` + `zod`.
- **Back-end:** Route Handlers em `src/app/api/**` (REST/JSON), validação com `zod`, Prisma ORM, PostgreSQL 16 via Docker Compose.
- **Auth:** Auth.js (NextAuth) com e-mail e senha (bcrypt) e sessão JWT carregando `role`.
- **Testes:** Vitest (unidade e integração, com Postgres de teste), `fast-check` (testes de propriedade), Playwright (E2E), `@axe-core/playwright` (acessibilidade); `tsx` para scripts.
- **Qualidade:** ESLint, Prettier, `tsc --noEmit`, cobertura via `@vitest/coverage-v8`.
- **Camadas (dependência só para baixo):**
  `app/(ui)` → `features/*` (componentes por módulo) → `app/api/*` (handlers) → `server/services` → `server/repositories` → Prisma.
  `src/domain/*` é **puro** (sem I/O, sem Prisma, sem React) e pode ser importado por qualquer camada.
- As versões exatas instaladas são registradas em `docs/STACK.md` na T0.1.

---

## 6. Contratos congelados

Os contratos são escritos na **Etapa 0** e ficam **congelados** depois do Gate G0. Para mudar um contrato depois disso, siga o processo da seção 8.5.

### 6.1 Estrutura de pastas

```
/
├─ CLAUDE.md                 # regras para agentes (seção 10)
├─ SPEC.md                   # este documento
├─ PENDENCIAS.md             # pendências humanas e decisões (seção 11)
├─ docs/
│  ├─ STATUS.md              # painel de progresso das etapas e gates
│  ├─ STACK.md               # versões instaladas
│  ├─ API.md                 # gerado a partir de src/contracts/api.ts
│  └─ gates/                 # relatórios de gate: G0.md, G1.md...
├─ fixtures/                 # livro-cap2.json, livro-meta-reversa.json, import-exemplo.csv
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts
├─ scripts/
│  ├─ gate.sh                # roda as verificações automáticas de um gate
│  └─ check-ownership.sh     # confere se o diff de uma tarefa só tocou seus arquivos
├─ src/
│  ├─ domain/                # regras puras: fases, calculos, saude, metaReversa, money, datas, config
│  ├─ contracts/             # schemas zod da API e tipos DTO
│  ├─ server/
│  │  ├─ db.ts
│  │  ├─ auth/               # config Auth.js, guards
│  │  ├─ repositories/
│  │  └─ services/
│  ├─ app/
│  │  ├─ (auth)/login/
│  │  ├─ (app)/              # pipeline, kanban, oportunidades/[id], empresas, dashboard, meta-reversa, gestor
│  │  └─ api/
│  ├─ features/              # componentes por módulo: pipeline, kanban, oportunidade, dashboard...
│  └─ components/ui/         # shadcn
├─ tests/
│  ├─ integration/
│  └─ e2e/
├─ docker-compose.yml
└─ .env.example
```

### 6.2 Modelo de dados (`prisma/schema.prisma`, contrato da T0.5)

```prisma
enum Role { VENDEDOR GESTOR }
enum Fase { PROSPECCAO REUNIAO PROPOSTA NEGOCIACAO NEG_AVANCADA FECHAMENTO }
enum StatusOportunidade { ABERTA GANHA PERDIDA }
enum Origem { INBOUND OUTBOUND INDICACAO OUTRO }
enum TipoAtividade { LIGACAO REUNIAO EMAIL WHATSAPP FOLLOW_UP NOTA }
enum PapelContato { DECISOR USUARIO INFLUENCIADOR COMPRADOR OUTRO }
enum MotivoPerda { PRECO TIMING CONCORRENTE SEM_RESPOSTA SEM_ORCAMENTO SEM_FIT OUTRO }

model User {
  id         String   @id @default(cuid())
  nome       String
  email      String   @unique
  senhaHash  String
  role       Role     @default(VENDEDOR)
  ativo      Boolean  @default(true)
  createdAt  DateTime @default(now())
  oportunidades Oportunidade[]
  metas         Meta[]
}

model Empresa {
  id        String   @id @default(cuid())
  nome      String
  segmento  String?
  site      String?
  criadoPorId String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  contatos      Contato[]
  oportunidades Oportunidade[]
  @@index([nome])
}

model Contato {
  id        String   @id @default(cuid())
  empresaId String
  empresa   Empresa  @relation(fields: [empresaId], references: [id])
  nome      String
  cargo     String?
  email     String?
  telefone  String?
  papel     PapelContato @default(OUTRO)
  createdAt DateTime @default(now())
}

model Oportunidade {
  id                    String   @id @default(cuid())
  titulo                String
  empresaId             String
  empresa               Empresa  @relation(fields: [empresaId], references: [id])
  ownerId               String
  owner                 User     @relation(fields: [ownerId], references: [id])
  valorCentavos         BigInt
  fase                  Fase     @default(PROSPECCAO)
  status                StatusOportunidade @default(ABERTA)
  mesExpectativa        String   // "YYYY-MM"
  origem                Origem   @default(OUTBOUND)
  indicadaPorEmpresaId  String?
  proximaAcao           String?
  proximaAcaoEm         DateTime?
  motivoPerda           MotivoPerda?
  detalhePerda          String?
  valorFechadoCentavos  BigInt?
  fechadaEm             DateTime?
  ultimaInteracaoEm     DateTime @default(now())
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
  deletedAt             DateTime?
  historico   HistoricoFase[]
  atividades  Atividade[]
  @@index([ownerId, status])
  @@index([mesExpectativa])
}

model HistoricoFase {
  id             String   @id @default(cuid())
  oportunidadeId String
  oportunidade   Oportunidade @relation(fields: [oportunidadeId], references: [id])
  deFase         Fase?
  paraFase       Fase?
  deStatus       StatusOportunidade?
  paraStatus     StatusOportunidade?
  pulouFases     Boolean  @default(false)
  userId         String
  em             DateTime @default(now())
  @@index([oportunidadeId, em])
}

model Atividade {
  id             String   @id @default(cuid())
  oportunidadeId String
  oportunidade   Oportunidade @relation(fields: [oportunidadeId], references: [id])
  userId         String
  tipo           TipoAtividade
  descricao      String
  em             DateTime
  createdAt      DateTime @default(now())
}

model Meta {
  id            String @id @default(cuid())
  userId        String
  user          User   @relation(fields: [userId], references: [id])
  mes           String // "YYYY-MM"
  valorCentavos BigInt
  @@unique([userId, mes])
}
```

### 6.3 Domínio (`src/domain`, assinaturas congeladas na T0.4)

```ts
// fases.ts
export type Fase = 'PROSPECCAO'|'REUNIAO'|'PROPOSTA'|'NEGOCIACAO'|'NEG_AVANCADA'|'FECHAMENTO';
export const FASES: ReadonlyArray<{ fase: Fase; rotulo: string; ordem: number; probabilidade: number }>;
export function probabilidadeDe(f: Fase): number;
export function ordemDe(f: Fase): number;

// tipos.ts
export interface OportunidadeCalc {
  id: string; valorCentavos: number; fase: Fase;
  status: 'ABERTA'|'GANHA'|'PERDIDA'; mesExpectativa: string;
  valorFechadoCentavos?: number|null; fechadaEm?: Date|null;
  proximaAcaoEm?: Date|null; ultimaInteracaoEm: Date; ownerId: string;
}

// calculos.ts
export function ponderadoDe(o: OportunidadeCalc): number;                        // RN-08
export function resumoPipeline(os: OportunidadeCalc[]): { brutoCentavos: number; ponderadoCentavos: number; diferencaPct: number; qtdAbertas: number }; // RN-09, RN-10
export function porFase(os: OportunidadeCalc[]): Array<{ fase: Fase; qtd: number; brutoCentavos: number; ponderadoCentavos: number; pctDoBruto: number }>; // RN-11
export function porMes(os: OportunidadeCalc[], hoje: Date): Array<{ mes: string; qtd: number; brutoCentavos: number; ponderadoCentavos: number; atrasado: boolean }>; // RN-12
export function realizadoDoMes(os: OportunidadeCalc[], mes: string): number;     // RN-13
export function forecastDoMes(os: OportunidadeCalc[], mes: string, metaCentavos: number|null): { realizadoCentavos: number; ponderadoMesCentavos: number; forecastCentavos: number; coberturaPct: number|null }; // RN-14

// metaReversa.ts
export interface EntradaMetaReversa { metaCentavos: number; ticketMedioCentavos: number; taxaPropostaVenda: number; taxaReuniaoProposta: number; taxaProspectReuniao: number }
export function calcularMetaReversa(e: EntradaMetaReversa): { vendas: number; propostas: number; reunioes: number; prospects: number }; // RN-15, RN-16
export function volumeAtual(os: OportunidadeCalc[], mes: string): { prospects: number; reunioes: number; propostas: number; ganhasNoMes: number }; // RN-17
export function taxasHistoricas(hist: HistoricoCalc[], hoje: Date): { taxaPropostaVenda: number; taxaReuniaoProposta: number; taxaProspectReuniao: number; fonte: 'historico'|'padrao_livro' }; // RN-18

// saude.ts
export type Alerta = { codigo: 'CONCENTRADO'|'TOPO_VAZIO'|'NADA_MADURO'|'PARADA'|'SEM_PROXIMO_PASSO'|'ATRASADA'|'META_DESCOBERTA'; severidade: 'aviso'|'critico'; oportunidadeId?: string; mensagem: string };
export function alertas(os: OportunidadeCalc[], hoje: Date, cobertura: number|null): Alerta[]; // RN-20 a RN-26

// transicoes.ts
export function validarMudancaFase(de: Fase, para: Fase): { ok: true; pulouFases: boolean };   // RN-28
export function validarGanho(input: unknown): Result; export function validarPerda(input: unknown): Result; // RN-04, RN-05

// money.ts / datas.ts
export function formatBRL(centavos: number): string;     // "R$ 353.000,00"
export function parseBRL(texto: string): number;         // "R$ 1.234,56" | "1234,56" | "1234.56" -> centavos
export function ceilDiv(a: number, b: number): number;
export function mesDe(d: Date, tz?: string): string;     // "YYYY-MM" em America/Sao_Paulo
export function mesAtual(hoje: Date): string;
```

### 6.4 API (`src/contracts/api.ts`, schemas zod congelados na T0.6)

Todas as rotas exigem sessão, exceto as do Auth.js. Erros seguem o formato `{ "error": { "code": string, "message": string, "details"?: unknown } }` com HTTP 400 (validação), 401, 404 (inclusive para recurso de outro dono), 409 (conflito) ou 500. Valores monetários trafegam **em centavos (number)**.

| Método | Rota | Corpo / Query | Resposta | Regras |
|---|---|---|---|---|
| GET | `/api/fases` | — | `FASES` | RN-01 |
| GET | `/api/empresas` | `?q=&page=` | lista paginada | RN-31 |
| POST | `/api/empresas` | `{nome, segmento?, site?}` | 201 Empresa | |
| GET/PATCH/DELETE | `/api/empresas/:id` | | | DELETE → 409 se houver oportunidades |
| GET/POST | `/api/empresas/:id/contatos` | `{nome, cargo?, email?, telefone?, papel}` | | |
| PATCH/DELETE | `/api/contatos/:id` | | | |
| GET | `/api/oportunidades` | `?status=&fase=&ownerId=&mes=&q=` | lista com `ponderadoCentavos` e `probabilidade` calculados | RN-02, RN-31/32 |
| POST | `/api/oportunidades` | `{titulo, empresaId, valorCentavos, fase?, mesExpectativa, origem?, indicadaPorEmpresaId?, proximaAcao?, proximaAcaoEm?}` | 201 | RN-27, RN-30 |
| GET/PATCH/DELETE | `/api/oportunidades/:id` | PATCH não aceita `fase`, `status` nem `probabilidade` | | RN-02, D12 |
| POST | `/api/oportunidades/:id/fase` | `{fase, confirmarPulo?: boolean}` | 200; 409 `PULO_NAO_CONFIRMADO` se pular sem confirmar | RN-28, RN-30 |
| POST | `/api/oportunidades/:id/ganhar` | `{valorFechadoCentavos?, fechadaEm?}` | 200 | RN-04, RN-29 |
| POST | `/api/oportunidades/:id/perder` | `{motivoPerda, detalhePerda?}` | 200 | RN-05 |
| POST | `/api/oportunidades/:id/reabrir` | — | 200 | RN-06 |
| GET | `/api/oportunidades/:id/historico` | — | lista | |
| GET/POST | `/api/oportunidades/:id/atividades` | `{tipo, descricao, em, proximaAcao?, proximaAcaoEm?}` | | RN-27 |
| GET | `/api/dashboard` | `?ownerId=|time&mes=YYYY-MM` | `{resumo, porFase, porMes, forecast, alertas}` | RN-09 a RN-14, RN-20 a RN-26 |
| GET | `/api/acoes-hoje` | `?ownerId=` | abertas com `proximaAcaoEm` até o fim do dia de hoje, além das que têm alerta SEM_PROXIMO_PASSO | RN-24 |
| GET/PUT | `/api/metas/:mes` | PUT `{userId, valorCentavos}` (só gestor para outros usuários) | | RN-32 |
| POST | `/api/meta-reversa` | `EntradaMetaReversa` + `?ownerId=&mes=` | `{necessario, atual, lacuna, taxasSugeridas}` | RN-15 a RN-18 |
| GET | `/api/export/pipeline.csv` | `?ownerId=&status=` | CSV | ver 6.5 |
| POST | `/api/import/pipeline` | multipart CSV | `{criadas, erros:[{linha, motivo}]}` | ver 6.5 |
| GET | `/api/usuarios` | — | só gestor | RN-32 |

### 6.5 Formato CSV (compatível com a planilha do livro)

- Separador `;`, codificação UTF-8 com BOM, primeira linha de cabeçalho.
- Colunas, nesta ordem: `Empresa;Valor (R$);Fase;Expectativa Mês Fechamento;% Chance;Pipeline Balanceado`.
- Na importação, as duas últimas colunas são **ignoradas** e recalculadas. `Fase` aceita os rótulos do livro (com ou sem acento, sem diferenciar maiúsculas; "Neg. Avançada" e "Negociação Avançada" são equivalentes). O mês aceita `MM/AAAA`, `AAAA-MM` ou nome do mês em pt-BR mais ano ("março/2027"). Empresa inexistente é criada. Uma linha inválida não aborta o arquivo: ela vai para `erros`.

---

## 7. Modelo de execução multiagente

### 7.1 Papéis

- **Orquestrador:** a sessão principal do Claude Code. Lê a spec, dispara as tarefas de cada onda em paralelo (subagentes), integra o resultado na `main`, roda os gates, atualiza `docs/STATUS.md` e `PENDENCIAS.md`. **Nunca aprova um gate com base apenas no relato de um agente: ele reexecuta as verificações.**
- **Agentes de tarefa:** cada um recebe **uma** tarefa `Tx.y`, trabalha num branch/worktree próprio (`task/Tx.y`), toca apenas os arquivos listados como seus, roda os próprios critérios de aceite e entrega um relatório no formato da seção 7.4.
- **Agente revisor (opcional, recomendado nos gates G1, G3 e G5):** um subagente novo, sem o contexto de quem implementou, que confere os critérios contra o código.

### 7.2 Regras de paralelismo

1. Uma tarefa só começa quando **todas** as suas dependências estão integradas na `main` e o gate da etapa anterior está aprovado.
2. Tarefas da mesma onda têm **posse exclusiva** de arquivos. Se uma tarefa precisar alterar um arquivo de outra, o agente registra isso no relatório e o orquestrador decide.
3. Arquivos compartilhados (`package.json`, `prisma/schema.prisma`, `src/contracts/*`, `src/domain/fases.ts`, `src/domain/tipos.ts`) só mudam na Etapa 0 ou pelo processo de mudança de contrato (8.5). Para instalar uma dependência nova numa etapa posterior, o agente pede ao orquestrador, que instala na `main` antes da integração.
4. Paralelismo recomendado: até **5 agentes simultâneos**.
5. Integração: o orquestrador integra na ordem numérica das tarefas da onda e roda `pnpm gate <etapa> --parcial` depois de cada integração.

### 7.3 Ciclo de vida de uma tarefa

```
PENDENTE → EM_ANDAMENTO → VERIFICANDO → (APROVADA → INTEGRADA) | FALHOU → (CORRIGINDO → VERIFICANDO) | BLOQUEADA
```

### 7.4 Relatório obrigatório de cada agente (vai na descrição do commit final e no `docs/STATUS.md`)

```
Tarefa: T1.1
Status: APROVADA | FALHOU | BLOQUEADA
Critérios:
  AC-1.1-a ✅ comando: pnpm vitest run src/domain/calculos.test.ts → exit 0
  AC-1.1-b ❌ motivo: ...
Arquivos alterados: (lista)
Fora da minha posse (pedido ao orquestrador): (lista ou "nenhum")
Pendências abertas: PEND-xxx (ou "nenhuma")
```

---

## 8. Protocolo de verificação, gates e falhas

### 8.1 Critério de aceite

Todo critério (`AC-x.y-z`) é **objetivo e verificável por comando** (exit 0, saída esperada, arquivo existente, contagem). Critérios visuais são verificados por teste Playwright com screenshot salvo em `docs/gates/evidencias/`.

### 8.2 Gate de etapa (`G0` a `G8`)

1. Todas as tarefas da etapa estão INTEGRADAS.
2. O orquestrador roda `pnpm gate <N>`, que executa o checklist automático da etapa (lint, typecheck, testes marcados `@etapaN` e testes de todas as etapas anteriores, para pegar regressão).
3. O orquestrador revisa **um a um** os critérios da etapa e marca cada um em `docs/gates/G<N>.md` com o comando e o resultado.
4. **Só com 100% dos critérios ✅** a etapa N+1 começa. Exceção: critérios marcados `[não-bloqueante]` podem ficar abertos se tiverem uma PEND registrada.

### 8.3 Quando um critério falha

```
Critério falhou
   │
   ├─ 1. Ler a saída completa do erro e reproduzir localmente.
   ├─ 2. Classificar a causa:
   │     A) Bug de implementação  → corrigir e verificar de novo (máx. 3 ciclos por critério).
   │     B) Ambiente / instável   → rodar de novo uma vez; se persistir, tratar como A ou C.
   │     C) Dependência humana    → registrar PEND 🔴 (8.4) e bloquear SÓ o que depende dela.
   │     D) Lacuna da spec        → registrar PEND 🟡 com opções e padrão; aplicar o padrão e seguir.
   │     E) Contrato errado        → processo de mudança de contrato (8.5).
   └─ 3. Depois de 3 ciclos de A sem sucesso → reclassificar (C, D ou E) com evidência.
```

**Exemplos de dependência humana (C):** Docker ou Postgres não instalado ou sem permissão; porta 5432 ocupada; falta de segredo/credencial (`AUTH_SECRET`, banco em nuvem, deploy); decisão de produto que muda dinheiro, segurança ou questão legal; aprovação de marca; dados que só o humano tem.

**Regra para lacunas (D):** o agente **assume o padrão e segue**, exceto quando a decisão (i) muda a fórmula de dinheiro do Bruto ou do Balanceado, (ii) afeta segurança ou permissão, (iii) é irreversível (ex.: migração destrutiva) ou (iv) tem implicação legal. Nesses quatro casos, ela vira 🔴 bloqueante só para a tarefa afetada.

### 8.4 Formato de entrada no `PENDENCIAS.md`

Dependência humana:

```markdown
### PEND-012 · 🔴 BLOQUEANTE · Dependência humana
- **Etapa / tarefa / critério:** E2 / T2.1 / AC-2.1-a
- **O que falhou:** `pnpm prisma migrate dev` → "Can't reach database server at localhost:5432"
- **Causa provável:** Docker não está rodando ou a porta 5432 está em uso.
- **Como resolver (passo a passo):**
  1. Abra o Docker Desktop e espere o status "running".
  2. Rode `docker compose up -d db` na raiz do projeto.
  3. Se a porta estiver ocupada, troque `DB_PORT` no `.env` (ex.: 5433).
  4. Responda nesta seção: "Resolvido".
- **Bloqueia:** T2.1, T2.2, T2.3 (e o gate G2)
- **Segue em paralelo:** T2.4 (mock de sessão), tarefas da Etapa 1 pendentes
- **Status:** ABERTA · aberta em AAAA-MM-DD
```

Lacuna de spec:

```markdown
### PEND-013 · 🟡 LACUNA · Decisão assumida
- **Etapa / tarefa:** E4 / T4.3
- **Contexto:** a spec não diz se a lista do pipeline deve mostrar oportunidades perdidas.
- **Opções:** A) Esconder (filtro "Abertas" padrão) · B) Mostrar todas · C) Abas separadas
- **Padrão assumido:** A — segue a planilha do livro, que só mostra o funil ativo.
- **Reversibilidade:** fácil (só UI)
- **Para mudar:** escreva "PEND-013: B" (ou C) abaixo; o orquestrador aplica na próxima rodada.
- **Status:** ASSUMIDA · aberta em AAAA-MM-DD
```

Ao iniciar cada etapa, o orquestrador lê o `PENDENCIAS.md`. Respostas humanas novas ("PEND-xxx: B", "Resolvido") são aplicadas antes de seguir, e a entrada vai para a seção "Resolvidas".

### 8.5 Mudança de contrato

1. O agente para e registra a necessidade no relatório (o que mudar e por quê).
2. O orquestrador avalia o impacto (quais tarefas já integradas usam o contrato), aplica a mudança na `main` numa tarefa própria `CC-n`, atualiza a seção 6 desta spec com uma nota "alterado em CC-n" e reroda os gates já aprovados que forem afetados.

---

## 9. Etapas de produção

**Convenções.** `Dep:` são as dependências. `Posse:` são os arquivos exclusivos da tarefa. Os comandos assumem a raiz do repositório. Todos os testes de domínio usam o relógio fixo `2027-03-15T12:00:00-03:00`, salvo indicação em contrário.

### Mapa de ondas (visão geral)

```
E0  Onda 0A: T0.1
    Onda 0B: T0.2 ‖ T0.3 ‖ T0.4 ‖ T0.5 ‖ T0.6 ‖ T0.7              → G0
E1  Onda 1A: T1.1 ‖ T1.2 ‖ T1.3 ‖ T1.4 ‖ T1.5 ‖ T1.6              → G1
E2  Onda 2A: T2.1 ‖ T2.4
    Onda 2B: T2.2 ‖ T2.3
    Onda 2C: T2.5                                                 → G2
E3  Onda 3A: T3.1 ‖ T3.2 ‖ T3.3 ‖ T3.4 ‖ T3.5
    Onda 3B: T3.6 ‖ T3.7                                          → G3
E4  Onda 4A: T4.1
    Onda 4B: T4.2 ‖ T4.3 ‖ T4.4 ‖ T4.5 ‖ T4.6
    Onda 4C: T4.7 ‖ T4.8                                          → G4
E5  Onda 5A: T5.1 ‖ T5.2 ‖ T5.3 ‖ T5.4                            → G5 (MVP pronto)
E6  Onda 6A: T6.1 ‖ T6.2 ‖ T6.3 ‖ T6.4 ‖ T6.5                     → G6
E7  Onda 7A: T7.1 → T7.2                                          → G7
E8  Onda 8A: T8.1 → T8.2                                          → G8
```

> **Atalho de paralelismo:** a Etapa 1 (domínio puro) não depende de banco. Se G0 passar mas o Docker estiver bloqueado por uma PEND humana, a Etapa 1 continua normalmente.

---

### ETAPA 0 — Fundação e contratos

**Objetivo:** repositório pronto, ferramentas configuradas, contratos escritos, documentos de controle criados.

#### T0.1 — Scaffold do projeto *(sozinha, Onda 0A)*
- **Dep:** nenhuma · **Posse:** tudo na raiz (é a primeira tarefa)
- **Tarefa:** `git init`; criar o app Next.js + TypeScript strict + Tailwind + ESLint + Prettier com pnpm; instalar as dependências da seção 5; criar a estrutura de pastas da 6.1 (com `.gitkeep`); scripts no `package.json`: `dev`, `build`, `lint`, `typecheck`, `test`, `test:int`, `test:e2e`, `gate`, `db:up`, `db:migrate`, `db:seed`; copiar este documento para `SPEC.md`; criar `docs/STACK.md` com as versões instaladas.
- **Critérios de aceite:**
  - [ ] **AC-0.1-a** `pnpm install --frozen-lockfile` → exit 0
  - [ ] **AC-0.1-b** `pnpm lint && pnpm typecheck` → exit 0
  - [ ] **AC-0.1-c** `pnpm build` → exit 0
  - [ ] **AC-0.1-d** `tsconfig.json` contém `"strict": true` (verificar com `grep`)
  - [ ] **AC-0.1-e** todas as pastas da seção 6.1 existem (`scripts/check-structure.sh` → exit 0)
  - [ ] **AC-0.1-f** `docs/STACK.md` lista as versões de Node, pnpm, Next, Prisma, Vitest e Playwright

#### T0.2 — Documentos de controle (`CLAUDE.md`, `PENDENCIAS.md`, `docs/STATUS.md`)
- **Dep:** T0.1 · **Posse:** `CLAUDE.md`, `PENDENCIAS.md`, `docs/STATUS.md`, `docs/gates/`
- **Tarefa:** criar os três arquivos com o conteúdo das seções 10 e 11. Pré-carregar no `PENDENCIAS.md` as decisões D01 a D12 (seção 4) como 🟡 ASSUMIDA e as pendências humanas conhecidas (PEND-H01 a PEND-H04).
- **Critérios de aceite:**
  - [ ] **AC-0.2-a** `CLAUDE.md` contém as seções "Regras de ouro", "Fluxo de tarefa", "Gates" e "Protocolo de falha" (`grep -c` = 4)
  - [ ] **AC-0.2-b** `PENDENCIAS.md` contém 12 entradas `D01`…`D12` e 4 entradas `PEND-H0x`
  - [ ] **AC-0.2-c** `docs/STATUS.md` lista todas as tarefas de T0.1 a T8.2 com status PENDENTE (exceto T0.1)

#### T0.3 — Infra local (Docker, env, scripts de gate)
- **Dep:** T0.1 · **Posse:** `docker-compose.yml`, `.env.example`, `scripts/gate.sh`, `scripts/check-ownership.sh`, `scripts/check-structure.sh`, `vitest.config.ts`, `vitest.integration.config.ts`, `playwright.config.ts`
- **Tarefa:** Compose com `db` (Postgres 16, volume nomeado, healthcheck) e `db_test` (outra porta, tmpfs). `.env.example` com `DATABASE_URL`, `DATABASE_URL_TEST`, `AUTH_SECRET`, `AUTH_URL`, `DB_PORT`. `gate.sh <N> [--parcial]` roda lint, typecheck, `vitest --project etapa≤N`, testes de integração (N ≥ 2) e E2E (N ≥ 4), gravando o resumo em `docs/gates/G<N>-auto.txt`. `check-ownership.sh <tarefa> <lista>` falha se o diff do branch tocar arquivos fora da lista. Vitest com thresholds de cobertura (domínio: 95% linhas e branches).
- **Critérios de aceite:**
  - [ ] **AC-0.3-a** `docker compose config` → exit 0
  - [ ] **AC-0.3-b** `docker compose up -d db && docker compose ps` mostra `db` como `healthy` em até 60 s `[se o Docker estiver indisponível: abrir PEND-H01, não-bloqueante para G0]`
  - [ ] **AC-0.3-c** `bash scripts/gate.sh 0` → exit 0 e cria `docs/gates/G0-auto.txt`
  - [ ] **AC-0.3-d** `bash scripts/check-ownership.sh` com um diff fora da posse retorna exit ≠ 0 (teste em `scripts/__tests__/`)
  - [ ] **AC-0.3-e** `.env.example` contém as 5 variáveis; `.env` está no `.gitignore`

#### T0.4 — Contrato de domínio (fases, tipos e assinaturas)
- **Dep:** T0.1 · **Posse:** `src/domain/fases.ts`, `src/domain/tipos.ts`, `src/domain/config.ts`, `src/domain/index.ts`, stubs `src/domain/{calculos,metaReversa,saude,transicoes,money,datas}.ts`
- **Tarefa:** implementar `fases.ts` por completo (RN-01) e `config.ts` com os limites de RN-20 a RN-26 e as taxas padrão de RN-15. Criar os demais arquivos **apenas com as assinaturas da seção 6.3**, cada uma lançando `new Error('NOT_IMPLEMENTED')`.
- **Critérios de aceite:**
  - [ ] **AC-0.4-a** teste `fases.test.ts`: 6 fases, ordens 1 a 6, probabilidades `[0,10,25,50,75,90]` nessa ordem
  - [ ] **AC-0.4-b** `pnpm typecheck` → exit 0 com todas as assinaturas da 6.3 exportadas por `src/domain/index.ts`
  - [ ] **AC-0.4-c** `grep -rE "from ['\"](@prisma|react|next)" src/domain` → nenhum resultado (domínio puro)

#### T0.5 — Contrato de dados (Prisma)
- **Dep:** T0.1 · **Posse:** `prisma/schema.prisma`, `src/server/db.ts`
- **Tarefa:** escrever o schema da seção 6.2 **exatamente**, com o client singleton em `db.ts`.
- **Critérios de aceite:**
  - [ ] **AC-0.5-a** `pnpm prisma validate` → exit 0
  - [ ] **AC-0.5-b** `pnpm prisma format` não altera o arquivo (`git diff --exit-code prisma/schema.prisma`)
  - [ ] **AC-0.5-c** os enums `Fase` do Prisma e de `src/domain/fases.ts` têm os mesmos 6 valores, na mesma ordem (teste `tests/contract/fase-sync.test.ts`)

#### T0.6 — Contrato de API (zod)
- **Dep:** T0.1 · **Posse:** `src/contracts/**`, `docs/API.md`, `scripts/gen-api-doc.ts`
- **Tarefa:** schemas zod de request e response para **todas** as rotas da tabela 6.4, o schema de erro padrão e um script que gera `docs/API.md` a partir dos schemas.
- **Critérios de aceite:**
  - [ ] **AC-0.6-a** `src/contracts/api.ts` exporta um objeto `ROTAS` com 1 entrada por linha da tabela 6.4 (teste conta ≥ 25 pares método+rota)
  - [ ] **AC-0.6-b** teste: o schema de PATCH de oportunidade **rejeita** `fase`, `status` e `probabilidade` (RN-02)
  - [ ] **AC-0.6-c** teste: todo campo monetário termina em `Centavos` e é `z.number().int().nonnegative()`
  - [ ] **AC-0.6-d** `pnpm tsx scripts/gen-api-doc.ts && git diff --exit-code docs/API.md` → exit 0

#### T0.7 — Fixtures douradas
- **Dep:** T0.1 · **Posse:** `fixtures/**`
- **Tarefa:** criar `livro-cap2.json` (seção 3.8), `livro-meta-reversa.json`, `import-exemplo.csv` (as 6 empresas do livro no formato 6.5, incluindo 1 linha inválida proposital e uma variação "Negociação Avançada") e `README.md` explicando a origem de cada fixture.
- **Critérios de aceite:**
  - [ ] **AC-0.7-a** `livro-cap2.json` tem 6 itens, soma de `valorCentavos` = `64000000` e `esperado.ponderadoCentavos` = `35300000`
  - [ ] **AC-0.7-b** `import-exemplo.csv` usa `;`, tem BOM e 7 linhas de dados (6 válidas + 1 inválida)

#### 🚦 Gate G0
- [ ] Todos os AC-0.x ✅ (AC-0.3-b pode estar ⏸ com PEND-H01)
- [ ] `bash scripts/gate.sh 0` → exit 0
- [ ] `docs/gates/G0.md` preenchido pelo orquestrador
- [ ] Tag `git tag g0` criada → **contratos congelados**

---

### ETAPA 1 — Núcleo de domínio (puro, 100% paralelo)

**Objetivo:** todas as regras de negócio implementadas e testadas sem banco nem UI. Esta é a etapa mais importante para a confiabilidade dos números.

#### T1.1 — Cálculos de pipeline (Bruto, Balanceado, diferença)
- **Dep:** G0 · **Posse:** `src/domain/calculos.ts` (funções `ponderadoDe`, `resumoPipeline`), `src/domain/calculos.resumo.test.ts`
- **Tarefa:** implementar RN-03 (filtro de abertas), RN-08, RN-09 e RN-10.
- **Critérios de aceite:**
  - [ ] **AC-1.1-a** com `fixtures/livro-cap2.json`: bruto `64000000`, ponderado `35300000`, diferença `44.84`, qtdAbertas `6`
  - [ ] **AC-1.1-b** lista vazia → `{0, 0, 0, 0}` (sem divisão por zero)
  - [ ] **AC-1.1-c** oportunidades GANHA e PERDIDA são ignoradas (teste com o dataset + 1 GANHA + 1 PERDIDA de R$ 999.999 → mesmo resultado de AC-1.1-a)
  - [ ] **AC-1.1-d** arredondamento: valor `333` centavos em REUNIAO → ponderado `33`; `335` → `34` (meio para cima)
  - [ ] **AC-1.1-e** teste de propriedade (fast-check, 1.000 casos): `0 ≤ ponderado ≤ 0,9 × bruto + n` (n = quantidade, tolerância de arredondamento)
  - [ ] **AC-1.1-f** cobertura do arquivo ≥ 95%

#### T1.2 — Distribuições, realizado e forecast
- **Dep:** G0 · **Posse:** `src/domain/calculos.ts` (funções `porFase`, `porMes`, `realizadoDoMes`, `forecastDoMes`), `src/domain/calculos.distrib.test.ts`
- **Nota de posse:** T1.1 e T1.2 compartilham `calculos.ts`. Para evitar conflito, T1.2 implementa em `src/domain/calculos.distrib.ts` e reexporta por `calculos.ts`; a única linha que T1.2 adiciona em `calculos.ts` é `export * from './calculos.distrib'`.
- **Tarefa:** RN-11, RN-12, RN-13 e RN-14.
- **Critérios de aceite:**
  - [ ] **AC-1.2-a** `porFase(livro-cap2)` retorna 6 linhas na ordem RN-01, com quantidades `[1,1,0,2,1,1]` e ponderados `[0, 800000, 0, 10500000, 15000000, 9000000]`
  - [ ] **AC-1.2-b** a soma de `pctDoBruto` das 6 fases está entre 99,99 e 100,01 quando bruto > 0
  - [ ] **AC-1.2-c** `porMes` com hoje = 2027-03-15 marca `2027-02` como `atrasado: true` e `2027-03` como `false`, ordenando os meses
  - [ ] **AC-1.2-d** realizado: uma GANHA com `fechadaEm` = `2027-03-31T23:30:00-03:00` conta em `2027-03` (não em abril, apesar de já ser abril em UTC)
  - [ ] **AC-1.2-e** forecast: realizado R$ 10.000 + abertas do mês com ponderado R$ 20.000 e meta R$ 60.000 → forecast `3000000`, cobertura `50.00`; meta nula → cobertura `null`
  - [ ] **AC-1.2-f** cobertura ≥ 95%

#### T1.3 — Meta reversa e taxas históricas
- **Dep:** G0 · **Posse:** `src/domain/metaReversa.ts`, `src/domain/metaReversa.test.ts`
- **Tarefa:** RN-15 a RN-18, usando `ceilDiv` com aritmética inteira.
- **Critérios de aceite:**
  - [ ] **AC-1.3-a** fixture `livro-meta-reversa.json` → `{4, 16, 32, 107}`
  - [ ] **AC-1.3-b** caso armadilha de float: meta 210, ticket 10, taxas 70/100/100 → vendas `21`, propostas `30` (não `31`, que é o que `Math.ceil(21 / 0.7)` daria), reuniões `30`, prospects `30`
  - [ ] **AC-1.3-c** taxas fora de 1 a 100, ticket ≤ 0 ou meta < 0 → erro de validação com o campo indicado
  - [ ] **AC-1.3-d** `volumeAtual(livro-cap2)` → prospects `6`, reuniões `5`, propostas `4`
  - [ ] **AC-1.3-e** `taxasHistoricas` com menos de 10 oportunidades → taxas `25/50/30` e `fonte: 'padrao_livro'`; com um histórico sintético de 20 oportunidades (10 chegaram a Proposta, 5 ganhas) → `taxaPropostaVenda = 50`
  - [ ] **AC-1.3-f** cobertura ≥ 95%

#### T1.4 — Saúde do funil (alertas)
- **Dep:** G0 · **Posse:** `src/domain/saude.ts`, `src/domain/saude.test.ts`
- **Tarefa:** RN-20 a RN-26, com mensagens em pt-BR (texto próprio, sem copiar o livro).
- **Critérios de aceite:**
  - [ ] **AC-1.4-a** `livro-cap2` + todas com próxima ação futura e interação recente → **zero** alertas de funil (CONCENTRADO, TOPO_VAZIO, NADA_MADURO)
  - [ ] **AC-1.4-b** 4 abertas, todas em PROSPECCAO → os alertas de funil são exatamente `CONCENTRADO` e `NADA_MADURO`; 3 abertas em PROSPECCAO → só `NADA_MADURO` (abaixo do mínimo de 4)
  - [ ] **AC-1.4-c** 5 abertas em NEG_AVANCADA → os alertas de funil são exatamente `CONCENTRADO` + `TOPO_VAZIO` (crítico)
  - Nota para AC-1.4-a a AC-1.4-c: as oportunidades de teste têm interação recente, mês de expectativa futuro e próxima ação futura, para isolar os alertas de funil dos alertas por oportunidade.
  - [ ] **AC-1.4-d** limites: interação há 13 dias → sem PARADA; há 14 dias → PARADA
  - [ ] **AC-1.4-e** SEM_PROXIMO_PASSO: aparece em REUNIAO sem próxima ação; **não** aparece em PROSPECCAO sem próxima ação; aparece quando `proximaAcaoEm` = ontem
  - [ ] **AC-1.4-f** ATRASADA e META_DESCOBERTA disparam conforme RN-25 e RN-26 (2 testes cada)
  - [ ] **AC-1.4-g** cobertura ≥ 95%

#### T1.5 — Transições e validações de status
- **Dep:** G0 · **Posse:** `src/domain/transicoes.ts`, `src/domain/transicoes.test.ts`
- **Tarefa:** RN-04, RN-05, RN-06, RN-28 e RN-29.
- **Critérios de aceite:**
  - [ ] **AC-1.5-a** matriz completa 6×6 de `validarMudancaFase`: `pulouFases = true` exatamente quando `ordem(para) − ordem(de) ≥ 2`
  - [ ] **AC-1.5-b** `validarPerda({motivoPerda:'OUTRO'})` sem detalhe → erro; com detalhe → ok
  - [ ] **AC-1.5-c** `validarGanho({})` → ok, com padrões preenchidos pelo chamador (documentado no JSDoc)
  - [ ] **AC-1.5-d** cobertura ≥ 95%

#### T1.6 — Dinheiro e datas
- **Dep:** G0 · **Posse:** `src/domain/money.ts`, `src/domain/datas.ts` e seus testes
- **Tarefa:** `formatBRL`, `parseBRL`, `ceilDiv`, `mesDe`, `mesAtual` e o parser de mês do CSV (`parseMesPlanilha`: `MM/AAAA`, `AAAA-MM`, "março/2027", "Mar/27").
- **Regra de `parseBRL`:** vírgula é sempre decimal. Sem vírgula, um ponto seguido de exatamente 3 dígitos é separador de milhar; caso contrário, é decimal.
- **Critérios de aceite:**
  - [ ] **AC-1.6-a** `formatBRL(35300000)` = `"R$ 353.000,00"` (normalizando o espaço não separável para comparação)
  - [ ] **AC-1.6-b** `parseBRL` aceita `"R$ 1.234,56"`, `"1234,56"`, `"1.234"` e `"1234.56"` → `123456`, `123456`, `123400`, `123456`; rejeita `"abc"` e negativos
  - [ ] **AC-1.6-c** round-trip: `parseBRL(formatBRL(x)) === x` para 1.000 inteiros aleatórios
  - [ ] **AC-1.6-d** `mesDe(new Date('2027-04-01T02:00:00Z'))` = `"2027-03"` (fuso de São Paulo)
  - [ ] **AC-1.6-e** `parseMesPlanilha` passa em 8 casos válidos e rejeita 4 inválidos
  - [ ] **AC-1.6-f** cobertura ≥ 95%

#### 🚦 Gate G1
- [ ] Todos os AC-1.x ✅
- [ ] `bash scripts/gate.sh 1` → exit 0
- [ ] Nenhuma função do domínio ainda lança `NOT_IMPLEMENTED` (`grep -r NOT_IMPLEMENTED src/domain` → vazio)
- [ ] **Revisão independente:** um subagente revisor, sem o contexto das tarefas, lê a seção 3 desta spec e o código de `src/domain` e confirma cada RN-01 a RN-28 implementada, ou lista as divergências. Divergências viram correções antes de aprovar.

---

### ETAPA 2 — Persistência e autenticação

#### T2.1 — Migração inicial e seed
- **Dep:** G1 · **Posse:** `prisma/migrations/**`, `prisma/seed.ts`, `tests/integration/setup.ts`
- **Tarefa:** migração inicial. O seed cria 1 gestor (`gestor@demo.local`), 2 vendedores (`ana@demo.local`, `bruno@demo.local`), todos com a senha de `SEED_PASSWORD` (padrão `demo1234`, apenas em ambiente de desenvolvimento), as 6 oportunidades do livro para a Ana e 4 oportunidades variadas para o Bruno, além de metas do mês atual. Criar o helper de integração que zera o `db_test` entre suítes.
- **Critérios de aceite:**
  - [ ] **AC-2.1-a** `pnpm db:migrate` em banco vazio → exit 0 `[depende de PEND-H01]`
  - [ ] **AC-2.1-b** `pnpm db:seed` duas vezes seguidas → exit 0 e sem duplicação (idempotente)
  - [ ] **AC-2.1-c** teste de integração: depois do seed, a soma de `valorCentavos` das abertas da Ana = `64000000`
  - [ ] **AC-2.1-d** o seed se recusa a rodar quando `NODE_ENV=production`

#### T2.2 — Repositório de oportunidades, histórico e atividades
- **Dep:** T2.1 · **Posse:** `src/server/repositories/oportunidades.ts`, `historico.ts`, `atividades.ts` e `tests/integration/repo-oportunidades.test.ts`
- **Tarefa:** CRUD com escopo de dono (recebe `ctx: {userId, role}`), conversão BigInt ↔ number na fronteira (rejeitando valores acima de `MAX_SAFE_INTEGER`), mudança de fase/status **em transação** junto com o `HistoricoFase` e a atualização de `ultimaInteracaoEm`, e exclusão lógica.
- **Critérios de aceite:**
  - [ ] **AC-2.2-a** um vendedor não enxerga uma oportunidade de outro (retorna `null`); o gestor enxerga
  - [ ] **AC-2.2-b** mudar de fase cria exatamente 1 `HistoricoFase` e atualiza `ultimaInteracaoEm`; se a gravação do histórico falhar (simulada), a fase **não** muda (rollback)
  - [ ] **AC-2.2-c** registrar uma atividade atualiza `ultimaInteracaoEm` e, se informada, a `proximaAcao`
  - [ ] **AC-2.2-d** oportunidade excluída some das listagens e da função que alimenta o dashboard
  - [ ] **AC-2.2-e** o mapper devolve o tipo `OportunidadeCalc` do domínio (verificado com `tsc`)

#### T2.3 — Repositório de empresas, contatos, metas e usuários
- **Dep:** T2.1 · **Posse:** `src/server/repositories/{empresas,contatos,metas,usuarios}.ts` e seus testes de integração
- **Critérios de aceite:**
  - [ ] **AC-2.3-a** a busca de empresa por nome ignora maiúsculas e acentos ("gama" encontra "Empresa Gama")
  - [ ] **AC-2.3-b** excluir uma empresa com oportunidades → erro `EMPRESA_COM_OPORTUNIDADES`
  - [ ] **AC-2.3-c** `upsert` de meta respeita `@@unique([userId, mes])`
  - [ ] **AC-2.3-d** só o criador ou um gestor edita empresas e contatos (RN-31)

#### T2.4 — Autenticação (Auth.js)
- **Dep:** G1 (não precisa de banco para o mock) · **Posse:** `src/server/auth/**`, `src/app/api/auth/**`, `src/middleware.ts`, `tests/integration/auth.test.ts`
- **Tarefa:** login por credenciais com bcrypt (custo ≥ 10), sessão JWT com `id` e `role`, middleware que redireciona quem não está logado para `/login` e devolve 401 nas rotas `/api`, e helpers `requireUser()` e `requireGestor()`.
- **Critérios de aceite:**
  - [ ] **AC-2.4-a** senha errada → 401; usuário `ativo=false` → 401
  - [ ] **AC-2.4-b** `GET /api/oportunidades` sem sessão → 401 com o formato de erro da 6.4
  - [ ] **AC-2.4-c** `requireGestor()` com vendedor → 404 (RN-33)
  - [ ] **AC-2.4-d** `AUTH_SECRET` ausente → o app falha no boot com uma mensagem clara (se faltar no ambiente: PEND humana com o comando `openssl rand -base64 32`)

#### T2.5 — Serviços (orquestram repositório e domínio)
- **Dep:** T2.2, T2.3 · **Posse:** `src/server/services/**` e testes
- **Tarefa:** `oportunidadesService` (criar, editar, moverFase, ganhar, perder, reabrir, usando `transicoes.ts`), `dashboardService` (busca abertas e ganhas no escopo e chama as funções de domínio, **sem recalcular nada fora do domínio**), `metaReversaService` e `importExportService`.
- **Critérios de aceite:**
  - [ ] **AC-2.5-a** `dashboardService` com o seed da Ana → resumo idêntico ao AC-1.1-a
  - [ ] **AC-2.5-b** `moverFase` de PROSPECCAO para PROPOSTA sem `confirmarPulo` → erro `PULO_NAO_CONFIRMADO`; com confirmação → ok e histórico com `pulouFases=true`
  - [ ] **AC-2.5-c** `grep -rn "\* *probabilidade\|/ *100" src/server` → nenhum cálculo de dinheiro fora de `src/domain`
  - [ ] **AC-2.5-d** gestor com `ownerId=time` agrega Ana e Bruno; vendedor que passa `ownerId` de outro → o parâmetro é ignorado e ele vê só os próprios dados

#### 🚦 Gate G2
- [ ] Todos os AC-2.x ✅ · `bash scripts/gate.sh 2` → exit 0 (inclui `test:int`)

---

### ETAPA 3 — API

Todas as tarefas: os handlers validam a entrada com os schemas de `src/contracts`, chamam **apenas serviços** e respondem conforme a 6.4. Cada tarefa entrega testes de integração HTTP em `tests/integration/api-<modulo>.test.ts`.

#### T3.1 — API de oportunidades
- **Dep:** G2 · **Posse:** `src/app/api/oportunidades/**`
- **Critérios de aceite:**
  - [ ] **AC-3.1-a** POST válido → 201 com `probabilidade` e `ponderadoCentavos` calculados; POST com `valorCentavos: 10.5` → 400
  - [ ] **AC-3.1-b** PATCH com `{fase:'FECHAMENTO'}` → 400 (RN-02)
  - [ ] **AC-3.1-c** `/fase`, `/ganhar`, `/perder` e `/reabrir` cobrem os casos felizes e de erro de RN-04 a RN-06 e RN-28 (mínimo de 8 testes)
  - [ ] **AC-3.1-d** vendedor B acessando a oportunidade da vendedora A → 404
  - [ ] **AC-3.1-e** `GET ?status=ABERTA&fase=NEGOCIACAO` no seed da Ana → 2 itens (Gama e Delta)

#### T3.2 — API de empresas e contatos
- **Dep:** G2 · **Posse:** `src/app/api/empresas/**`, `src/app/api/contatos/**`
- **Critérios de aceite:**
  - [ ] **AC-3.2-a** CRUD completo com paginação (`page`, `pageSize` ≤ 100)
  - [ ] **AC-3.2-b** DELETE de empresa com oportunidades → 409
  - [ ] **AC-3.2-c** `papel` aceita só os 5 valores do enum

#### T3.3 — API de atividades, histórico e ações de hoje
- **Dep:** G2 · **Posse:** `src/app/api/oportunidades/[id]/atividades/**`, `src/app/api/oportunidades/[id]/historico/**`, `src/app/api/acoes-hoje/**`
- **Nota de posse:** T3.1 não cria as subpastas `atividades` e `historico`.
- **Critérios de aceite:**
  - [ ] **AC-3.3-a** POST de atividade com `proximaAcaoEm` atualiza a oportunidade (o GET em seguida reflete a mudança)
  - [ ] **AC-3.3-b** `/acoes-hoje` com relógio fixo devolve as ações vencendo hoje e as oportunidades com SEM_PROXIMO_PASSO, sem duplicar

#### T3.4 — API de dashboard
- **Dep:** G2 · **Posse:** `src/app/api/dashboard/**`
- **Critérios de aceite:**
  - [ ] **AC-3.4-a** a Ana logada recebe `resumo` = `{brutoCentavos: 64000000, ponderadoCentavos: 35300000, diferencaPct: 44.84, qtdAbertas: 6}`
  - [ ] **AC-3.4-b** o gestor com `ownerId=time` recebe bruto = Ana + Bruno (o valor esperado é calculado pelo próprio teste a partir do seed)
  - [ ] **AC-3.4-c** a resposta valida contra o schema de response do contrato
  - [ ] **AC-3.4-d** p95 < 300 ms com 2.000 oportunidades sintéticas no banco de teste (`tests/perf/dashboard.test.ts`) `[não-bloqueante]`

#### T3.5 — API de metas, meta reversa, fases e usuários
- **Dep:** G2 · **Posse:** `src/app/api/{metas,meta-reversa,fases,usuarios}/**`
- **Critérios de aceite:**
  - [ ] **AC-3.5-a** POST `/meta-reversa` com a entrada do livro → `necessario = {4,16,32,107}`; `atual` reflete o seed (prospects 6, reuniões 5, propostas 4 para a Ana)
  - [ ] **AC-3.5-b** vendedor fazendo PUT de meta de outro usuário → 404; gestor → 200
  - [ ] **AC-3.5-c** `GET /api/fases` é idêntico a `FASES`

#### T3.6 — Importação e exportação CSV
- **Dep:** T3.1, T3.2 · **Posse:** `src/app/api/{import,export}/**`, `src/server/csv/**`
- **Critérios de aceite:**
  - [ ] **AC-3.6-a** importar `fixtures/import-exemplo.csv` → `criadas: 6`, `erros: [{linha: <a inválida>, motivo}]`
  - [ ] **AC-3.6-b** depois da importação num usuário vazio, o dashboard dá bruto `64000000` e ponderado `35300000`
  - [ ] **AC-3.6-c** exportar e reimportar num usuário vazio dá o mesmo bruto e ponderado (round-trip)
  - [ ] **AC-3.6-d** o arquivo exportado abre no Excel pt-BR com acentos corretos (BOM presente, separador `;`; teste confere os bytes iniciais `EF BB BF`)
  - [ ] **AC-3.6-e** arquivo > 5 MB ou com mais de 5.000 linhas → 400 com mensagem clara

#### T3.7 — Documentação viva da API
- **Dep:** T3.1 a T3.5 · **Posse:** `docs/API.md`, `tests/contract/rotas-implementadas.test.ts`
- **Critérios de aceite:**
  - [ ] **AC-3.7-a** teste: toda rota de `ROTAS` (contrato) tem um handler correspondente em `src/app/api` e vice-versa
  - [ ] **AC-3.7-b** `docs/API.md` regenerado, sem diff

#### 🚦 Gate G3
- [ ] Todos os AC-3.x ✅ (exceto os não-bloqueantes) · `bash scripts/gate.sh 3` → exit 0
- [ ] Revisor independente confere RN-31 a RN-33 (permissões) em todas as rotas e lista as rotas testadas sem sessão e com outro dono

---

### ETAPA 4 — Interface (pt-BR)

Diretrizes para todas as tarefas: textos em pt-BR, valores com `formatBRL`, layout responsivo (desktop primeiro, utilizável a partir de 390 px), sem cálculo de dinheiro no front (os números vêm da API), estados de carregando, vazio e erro em toda tela, e `data-testid` nos elementos usados pelo E2E.

#### T4.1 — Shell do app, login e navegação *(Onda 4A, sozinha)*
- **Dep:** G3 · **Posse:** `src/app/(auth)/**`, `src/app/(app)/layout.tsx`, `src/features/shell/**`, `src/components/ui/**`, `src/lib/api-client.ts`
- **Tarefa:** tela de login; layout com menu (Pipeline, Kanban, Dashboard, Meta Reversa, Empresas e, para gestores, Time); seletor de vendedor para o gestor; cliente HTTP tipado com os contratos; componentes base do shadcn.
- **Critérios de aceite:**
  - [ ] **AC-4.1-a** E2E: login da Ana leva a `/pipeline`; logout volta para `/login`
  - [ ] **AC-4.1-b** E2E: o item "Time" aparece para o gestor e não aparece para a vendedora
  - [ ] **AC-4.1-c** axe: 0 violações sérias ou críticas na tela de login

#### T4.2 — Kanban do funil
- **Dep:** T4.1 · **Posse:** `src/app/(app)/kanban/**`, `src/features/kanban/**`
- **Tarefa:** 6 colunas na ordem RN-01. Cada cabeçalho mostra o nome, a %, a quantidade, o bruto e o ponderado da coluna. Cada card mostra empresa, título, valor, mês e ícones de alerta. Arrastar entre colunas chama `/fase`; pular fases abre um diálogo de confirmação (RN-28). Arrastes também funcionam pelo teclado.
- **Critérios de aceite:**
  - [ ] **AC-4.2-a** E2E: com o seed da Ana, o cabeçalho de "Negociação" mostra `2`, `R$ 210.000,00` e `R$ 105.000,00`
  - [ ] **AC-4.2-b** E2E: arrastar Beta de Reunião para Proposta atualiza os totais das duas colunas sem recarregar a página
  - [ ] **AC-4.2-c** E2E: arrastar Alpha de Prospecção para Negociação abre o diálogo; cancelar mantém Alpha em Prospecção
  - [ ] **AC-4.2-d** E2E: mover pelo teclado (foco + atalho) funciona em pelo menos uma transição

#### T4.3 — Pipeline em lista (estilo planilha)
- **Dep:** T4.1 · **Posse:** `src/app/(app)/pipeline/**`, `src/features/pipeline-lista/**`
- **Tarefa:** tabela com as colunas da planilha (Empresa, Valor, Fase, Mês de Fechamento, % Chance e Pipeline Balanceado), em que as colunas calculadas ficam visualmente "travadas" (cinza, somente leitura). Edição inline de valor, fase (lista suspensa) e mês. Rodapé com os totais Bruto e Balanceado. Filtros por status, fase e mês; ordenação por coluna; botões de importar e exportar CSV.
- **Critérios de aceite:**
  - [ ] **AC-4.3-a** E2E: o rodapé mostra `R$ 640.000,00` e `R$ 353.000,00` com o seed da Ana
  - [ ] **AC-4.3-b** E2E: mudar o valor de Prime para R$ 200.000 inline atualiza o Balanceado da linha para `R$ 180.000,00` e o total para `R$ 443.000,00`
  - [ ] **AC-4.3-c** as células de % e Balanceado não são editáveis (o teste tenta digitar e falha)
  - [ ] **AC-4.3-d** E2E: importar `fixtures/import-exemplo.csv` mostra o resumo "6 criadas, 1 erro (linha X: motivo)"

#### T4.4 — Formulário e detalhe da oportunidade
- **Dep:** T4.1 · **Posse:** `src/app/(app)/oportunidades/**`, `src/features/oportunidade/**`
- **Tarefa:** formulário de criação e edição (empresa com autocomplete e opção de criar, valor com máscara BRL, mês, origem, indicada por, próxima ação). A página de detalhe tem cabeçalho com fase e %, botões Avançar fase, Ganhar (com o lembrete de indicações, RN-29), Perder (com motivo) e Reabrir, além de uma linha do tempo que junta histórico e atividades e um formulário rápido de atividade com "próxima ação".
- **Critérios de aceite:**
  - [ ] **AC-4.4-a** E2E: criar uma oportunidade de R$ 50.000 em Reunião → ela aparece no kanban com ponderado `R$ 5.000,00`
  - [ ] **AC-4.4-b** E2E: Ganhar fora de Fechamento pede confirmação; depois de ganhar aparece o lembrete "Peça indicações"
  - [ ] **AC-4.4-c** E2E: Perder com motivo "Outro" sem detalhe bloqueia o envio e mostra o erro no campo
  - [ ] **AC-4.4-d** E2E: registrar uma atividade com próxima ação para amanhã remove o alerta "Sem próximo passo" do card

#### T4.5 — Dashboard
- **Dep:** T4.1 · **Posse:** `src/app/(app)/dashboard/**`, `src/features/dashboard/**`
- **Tarefa:** cartões (Bruto, Balanceado, Diferença %, Realizado do mês, Meta, Forecast e Cobertura); gráfico Bruto x Balanceado; barras por fase (quantidade e valor); barras por mês com os atrasados destacados; lista de alertas com link para cada oportunidade; texto curto explicando que o Balanceado é o número de planejamento e o Bruto mede volume.
- **Critérios de aceite:**
  - [ ] **AC-4.5-a** E2E: os cartões mostram `R$ 640.000,00`, `R$ 353.000,00` e `44,84%` para a Ana
  - [ ] **AC-4.5-b** E2E: o gráfico por fase tem 6 barras, inclusive "Proposta" com 0
  - [ ] **AC-4.5-c** E2E: o gestor alterna entre "Ana", "Bruno" e "Time" e os números mudam conforme a API
  - [ ] **AC-4.5-d** screenshot salvo em `docs/gates/evidencias/dashboard.png`; axe com 0 violações sérias

#### T4.6 — Calculadora de meta reversa
- **Dep:** T4.1 · **Posse:** `src/app/(app)/meta-reversa/**`, `src/features/meta-reversa/**`
- **Tarefa:** campos meta, ticket médio e 3 taxas (pré-preenchidas com `taxasSugeridas` e a indicação "histórico" ou "padrão do livro"); resultado em funil visual mostrando necessário x atual x lacuna por nível; destaque visual quando o atual < necessário ("volte ao topo do funil").
- **Critérios de aceite:**
  - [ ] **AC-4.6-a** E2E: a entrada do livro mostra 4, 16, 32 e 107
  - [ ] **AC-4.6-b** E2E: para a Ana, o nível "Propostas" mostra atual 4, necessário 16 e lacuna 12, com destaque
  - [ ] **AC-4.6-c** taxa 0 ou 101 → erro de validação no campo, sem chamar a API

#### T4.7 — Empresas e contatos
- **Dep:** T4.1 · **Posse:** `src/app/(app)/empresas/**`, `src/features/empresas/**`
- **Critérios de aceite:**
  - [ ] **AC-4.7-a** E2E: criar uma empresa e um contato com papel "Decisor"; o contato aparece no detalhe da empresa
  - [ ] **AC-4.7-b** o detalhe da empresa lista suas oportunidades, com totais bruto e ponderado vindos da API

#### T4.8 — Visão do gestor (Time)
- **Dep:** T4.5 · **Posse:** `src/app/(app)/time/**`, `src/features/time/**`
- **Tarefa:** tabela por vendedor com bruto, balanceado, diferença %, realizado, meta, cobertura e quantidade de alertas críticos; edição de meta mensal por vendedor; reatribuição de dono de uma oportunidade.
- **Critérios de aceite:**
  - [ ] **AC-4.8-a** E2E: a linha da Ana mostra `R$ 640.000,00` / `R$ 353.000,00`
  - [ ] **AC-4.8-b** E2E: o gestor define a meta da Ana e a cobertura dela no dashboard muda
  - [ ] **AC-4.8-c** vendedor que acessa `/time` → página 404

#### 🚦 Gate G4
- [ ] Todos os AC-4.x ✅ · `bash scripts/gate.sh 4` → exit 0 (inclui E2E)
- [ ] Screenshots de kanban, pipeline, dashboard e meta reversa salvos em `docs/gates/evidencias/`

---

### ETAPA 5 — Integração, qualidade e entrega do MVP

#### T5.1 — Jornada E2E completa ("do livro ao forecast")
- **Dep:** G4 · **Posse:** `tests/e2e/jornada-livro.spec.ts`
- **Tarefa:** um único teste que, partindo de um usuário vazio, cadastra as 6 empresas do livro pela UI, confere Bruto e Balanceado, move Beta até Fechamento passando por cada fase, ganha Prime, perde Alpha com motivo, e confere os números finais calculados pelo próprio teste usando o domínio.
- **Critérios de aceite:**
  - [ ] **AC-5.1-a** o teste passa 3 vezes seguidas (`--repeat-each=3`) sem instabilidade

#### T5.2 — Acessibilidade e responsividade
- **Dep:** G4 · **Posse:** `tests/e2e/a11y.spec.ts`, `tests/e2e/responsivo.spec.ts`, correções pontuais de CSS (listar no relatório)
- **Critérios de aceite:**
  - [ ] **AC-5.2-a** axe: 0 violações sérias ou críticas em todas as telas do MVP
  - [ ] **AC-5.2-b** a 390 px de largura, pipeline, dashboard e detalhe não têm rolagem horizontal na página (o kanban pode rolar dentro do próprio contêiner)

#### T5.3 — Revisão de segurança
- **Dep:** G4 · **Posse:** `docs/SEGURANCA.md`, `tests/integration/seguranca.test.ts`
- **Critérios de aceite:**
  - [ ] **AC-5.3-a** teste: para **toda** rota de `ROTAS`, uma chamada sem sessão → 401 e uma com outro dono → 404 (quando aplicável)
  - [ ] **AC-5.3-b** `pnpm audit --prod` sem vulnerabilidades altas ou críticas (se houver sem correção disponível: PEND 🟡 com a justificativa)
  - [ ] **AC-5.3-c** cabeçalhos de segurança (CSP, X-Frame-Options e Referrer-Policy) presentes nas respostas

#### T5.4 — README e manual curto
- **Dep:** G4 · **Posse:** `README.md`, `docs/MANUAL.md`
- **Tarefa:** README com pré-requisitos, `docker compose up`, migração, seed, `pnpm dev`, usuários de demonstração e como rodar os testes. Manual curto (pt-BR) para o vendedor: as 6 fases e suas %, Bruto x Balanceado, como ler os alertas, como usar a meta reversa e como importar a planilha antiga.
- **Critérios de aceite:**
  - [ ] **AC-5.4-a** um subagente revisor, num clone limpo, segue **só** o README e chega ao app rodando com o login da Ana (relata cada comando e o resultado)
  - [ ] **AC-5.4-b** o manual cita as 6 fases com as % de RN-01 (teste com grep)

#### 🚦 Gate G5 — MVP pronto
- [ ] Todos os AC-5.x ✅ · `bash scripts/gate.sh 5` → exit 0
- [ ] `PENDENCIAS.md` sem nenhuma 🔴 aberta que afete o MVP
- [ ] Tag `v1.0.0-mvp` · o orquestrador avisa o humano com um resumo de 5 linhas e o link para `docs/gates/G5.md`

---

### ETAPA 6 — Ferramentas do método 3C (pós-MVP)

**Padrão para T6.1 a T6.5:** `Dep:` G5 + CC-1 · `Posse:` `src/features/<modulo>/**`, `src/app/api/<modulo>/**`, `src/domain/<modulo>.ts` (quando houver regra), testes próprios e a própria migração. O `<modulo>` é `checklist3c`, `atores`, `cenarios`, `objecoes` ou `indicacoes`.

Cada tarefa adiciona tabelas próprias via **uma migração por tarefa**, com nome prefixado pelo ID (`20xx_t6_1_checklist`). As migrações são integradas em sequência pelo orquestrador, porque mexem em arquivo compartilhado (`schema.prisma`). Antes da Onda 6A, o orquestrador registra a mudança de contrato `CC-1` com os modelos novos abaixo, para que as tarefas sigam em paralelo sobre um schema já combinado.

Modelos do CC-1: `ChecklistItem(oportunidadeId, fase, chave, feito, em)`, `AtorOportunidade(oportunidadeId, contatoId, papel, motivacao, observacao)`, `CenarioProposta(oportunidadeId, tipo MINIMO|INTERMEDIARIO|MAXIMO, valorCentavos, entregaveis Json, escolhido Boolean)`, `Objecao(oportunidadeId, texto, natureza RACIONAL|EMOCIONAL, tecnica, resolvida Boolean, em)`, `Indicacao(oportunidadeOrigemId, nomeIndicado, empresaIndicada?, contato?, oportunidadeGeradaId?, em)` e o campo `Oportunidade.qtdFollowUps Int @default(0)`.

#### T6.1 — Checklist 3C por fase
- **Tarefa:** itens padrão por fase (definidos em `src/domain/checklist3c.ts`, texto próprio): Prospecção ("abordagem focada no benefício do cliente", "convite para conversa feito"); Reunião ("rapport", "5 a 8 perguntas de descoberta", "problema e urgência confirmados", "**Combinado feito**", "decisores mapeados"); Proposta ("apresentação conectada às dores", "Verificação sem dúvidas pendentes", "proposta apresentada ao vivo", "3 cenários"); Negociação ("objeções esclarecidas", "concessões planejadas", "plano B definido"); Neg. Avançada ("próxima reunião com o decisor agendada"); Fechamento ("indicações pedidas"). Ao avançar de fase com itens pendentes, mostrar um aviso (sem bloquear).
- **Critérios de aceite:**
  - [ ] **AC-6.1-a** o detalhe da oportunidade mostra o checklist da fase atual; marcar um item persiste
  - [ ] **AC-6.1-b** avançar de Reunião com "Combinado feito" desmarcado mostra o aviso; confirmar segue normalmente
  - [ ] **AC-6.1-c** o checklist **não altera** a % nem o ponderado (teste de regressão com o golden dataset)

#### T6.2 — Mapa de atores
- **Tarefa:** associar contatos da empresa à oportunidade com papel (Decisor, Usuário, Influenciador, Comprador) e motivação; alerta suave "sem Decisor mapeado" a partir de Proposta.
- **Critérios de aceite:**
  - [ ] **AC-6.2-a** E2E: adicionar Decisor e Comprador; o alerta some quando há um Decisor
  - [ ] **AC-6.2-b** o mesmo contato não pode ter o mesmo papel duas vezes na mesma oportunidade

#### T6.3 — Proposta em 3 cenários
- **Tarefa:** cadastro dos cenários Mínimo, Intermediário e Máximo com entregáveis e valores; ao marcar um cenário como "escolhido", oferecer a atualização do `valorCentavos` da oportunidade (com confirmação).
- **Critérios de aceite:**
  - [ ] **AC-6.3-a** validação: Mínimo ≤ Intermediário ≤ Máximo
  - [ ] **AC-6.3-b** escolher o Intermediário e confirmar atualiza o valor, e o ponderado é recalculado pela API

#### T6.4 — Objeções e follow-ups
- **Tarefa:** registro de objeções (texto, natureza racional ou emocional, técnica usada, resolvida). Atividades do tipo `FOLLOW_UP` incrementam `qtdFollowUps`; o card mostra "Follow-up n" e, quando n ≥ 4 e a oportunidade está aberta, uma dica de persistência (a maioria das vendas pede mais contatos do que isso).
- **Critérios de aceite:**
  - [ ] **AC-6.4-a** 4 atividades FOLLOW_UP → `qtdFollowUps = 4` e a dica aparece
  - [ ] **AC-6.4-b** um relatório simples lista as objeções mais frequentes por natureza

#### T6.5 — Indicações
- **Tarefa:** ao ganhar, abrir um formulário opcional de indicações (várias linhas). Cada indicação pode virar uma oportunidade nova com `origem=INDICACAO` e `indicadaPorEmpresaId`. O dashboard ganha o cartão "Indicações no mês" e a taxa de conversão de oportunidades com origem indicação x outras.
- **Critérios de aceite:**
  - [ ] **AC-6.5-a** E2E: ganhar Prime, registrar 2 indicações e converter 1 → nova oportunidade em Prospecção com origem Indicação
  - [ ] **AC-6.5-b** o cartão de indicações mostra 2

#### 🚦 Gate G6
- [ ] Todos os AC-6.x ✅ · regressão completa (G1 a G5) verde · `bash scripts/gate.sh 6` → exit 0

---

### ETAPA 7 — Performance Book

#### T7.1 — Modelo e API do Performance Book
- **Dep:** G6 (ou G5, se você decidir pular a Etapa 6) · **Posse:** migração própria, `src/app/api/performance/**`, `src/server/{repositories,services}/performance.ts`
- **Tarefa:** modelo `RegistroPerformance(userId, data, periodicidade DIARIO|SEMANAL, objetivo, sistemaMentalPct 0–100, sistemaTecnicoPct 0–100, oQueFez, oQueAprendeu, solucoesEncontradas, solucoesBuscando, oQueFezDeBom, metaFinal)`, único por `(userId, data)`, e as rotas CRUD. Pré-preencher `oQueFez` com as atividades do dia registradas no CRM.
- **Critérios de aceite:**
  - [ ] **AC-7.1-a** % fora de 0 a 100 → 400
  - [ ] **AC-7.1-b** o GET de um dia com 3 atividades registradas devolve a sugestão de `oQueFez` com as 3

#### T7.2 — UI do Performance Book
- **Dep:** T7.1 · **Posse:** `src/app/(app)/performance/**`, `src/features/performance/**`
- **Tarefa:** formulário diário com os 8 campos e dicas de linguagem voltada para a solução (ex.: o campo de soluções buscadas sugere a frase "Estou buscando uma forma de…"); gráfico de evolução dos dois percentuais; a meta final vem da meta do mês.
- **Critérios de aceite:**
  - [ ] **AC-7.2-a** E2E: preencher e salvar o dia; o gráfico mostra o ponto
  - [ ] **AC-7.2-b** não há nenhum campo de "erros" ou "o que deu errado" (alinhado ao princípio do Cap. 12; teste por texto)

#### 🚦 Gate G7
- [ ] Todos os AC-7.x ✅ · regressão verde

---

### ETAPA 8 — Deploy (depende de decisões humanas)

#### T8.1 — Preparação para produção
- **Dep:** G5 (pode rodar em paralelo às Etapas 6 e 7) · **Posse:** `Dockerfile`, `docker-compose.prod.yml`, `src/app/api/health/**`, `docs/DEPLOY.md`
- **Tarefa:** `Dockerfile` de produção (multi-stage), `docker-compose.prod.yml`, `/api/health`, logs estruturados, rotina de backup do Postgres documentada e variáveis de produção documentadas.
- **Critérios de aceite:**
  - [ ] **AC-8.1-a** `docker build` → exit 0; imagem < 400 MB
  - [ ] **AC-8.1-b** `/api/health` → 200 com `{db: "ok"}`

#### T8.2 — Deploy no destino escolhido
- **Dep:** PEND-H03 resolvida (destino e credenciais)
- **Critérios de aceite:**
  - [ ] **AC-8.2-a** a URL pública responde ao login; smoke test E2E (login + dashboard) passa contra a URL
  - [ ] **AC-8.2-b** o seed de demonstração **não** roda em produção; o primeiro gestor é criado pelo comando `pnpm admin:create` documentado

#### 🚦 Gate G8
- [ ] Todos os AC-8.x ✅ · o humano confirma o acesso no `PENDENCIAS.md`

---

## 10. Conteúdo inicial do `CLAUDE.md` (criado na T0.2)

```markdown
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
```

---

## 11. Conteúdo inicial do `PENDENCIAS.md` e do `docs/STATUS.md`

### 11.1 `PENDENCIAS.md`

```markdown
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
- Status: ABERTA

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
(vazio)
```

### 11.2 `docs/STATUS.md`

```markdown
# STATUS

| Etapa | Gate | Situação | Data |
|---|---|---|---|
| E0 Fundação e contratos | G0 | ⏳ | |
| E1 Domínio | G1 | ⏳ | |
| E2 Persistência e auth | G2 | ⏳ | |
| E3 API | G3 | ⏳ | |
| E4 UI | G4 | ⏳ | |
| E5 MVP | G5 | ⏳ | |
| E6 Método 3C | G6 | ⏳ | |
| E7 Performance Book | G7 | ⏳ | |
| E8 Deploy | G8 | ⏳ | |

## Tarefas
| ID | Onda | Status | Agente/branch | Critérios ✅/total | PENDs |
|---|---|---|---|---|---|
| T0.1 | 0A | PENDENTE | | 0/6 | |
| ... (uma linha por tarefa até T8.2) |
```

---

## 12. Prompt de arranque para o Claude Code

Coloque este arquivo como `SPEC.md` na raiz de uma pasta vazia, abra o Claude Code nela e envie:

```
Você é o ORQUESTRADOR deste projeto. Leia SPEC.md inteiro antes de agir.

Regras:
- Execute as etapas na ordem (E0 → E8), respeitando as ondas da seção 9.
- Dentro de cada onda, dispare as tarefas independentes em PARALELO com subagentes
  (um subagente por tarefa, cada um em seu branch/worktree `task/Tx.y`), até 5 ao mesmo tempo.
- Dê a cada subagente: o texto completo da tarefa (Dep, Posse, Tarefa, Critérios),
  o CLAUDE.md e as seções da SPEC que a tarefa cita (RN-xx, contratos).
- Ao receber cada relatório, integre na main e REEXECUTE você mesmo os critérios.
- Ao fim de cada etapa, rode `bash scripts/gate.sh <N>`, preencha docs/gates/G<N>.md
  critério a critério e só avance com 100% ✅.
- Falhas: siga SPEC.md §8.3. Dependência humana → PENDENCIAS.md com "Como resolver";
  lacuna → opções + padrão assumido, e siga.
- No início de cada etapa, leia PENDENCIAS.md e aplique minhas respostas.
- Ao terminar o G5 (MVP), pare e me mande um resumo antes de iniciar a Etapa 6.

Comece pela T0.1.
```
