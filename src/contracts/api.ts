/**
 * Contrato da API (SPEC §6.4), congelado no G0. Usado pelo servidor e pela UI:
 * só pode importar zod e módulos puros de `src/domain` (nunca Prisma ou código de servidor).
 *
 * Convenções: dinheiro em centavos inteiros (campos terminados em `Centavos`), datas como string
 * ISO 8601, meses como "YYYY-MM". O front não soma dinheiro: os totais vêm nas respostas.
 */
import { z } from 'zod';
import { FASES, type Fase } from '../domain/fases';
import type { Alerta } from '../domain/saude';
import type { Status } from '../domain/tipos';

// ---------------------------------------------------------------------------
// Primitivos
// ---------------------------------------------------------------------------

const centavos = z.number().int().nonnegative();
const contagem = z.number().int().nonnegative();
const percentual = z.number().nonnegative();
const id = z.string().min(1);
const dataIso = z.iso.datetime({ offset: true });
const texto = (max: number) => z.string().trim().min(1).max(max);

export const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use o formato AAAA-MM');

/** Valor de `ownerId` que o gestor usa para "time inteiro". Para vendedor o `ownerId` é ignorado. */
export const OWNER_TIME = 'time';

export const faseSchema = z.enum(FASES.map((f) => f.fase) as [Fase, ...Fase[]]);
export const statusSchema = z.enum(['ABERTA', 'GANHA', 'PERDIDA'] as const satisfies readonly Status[]);
export const roleSchema = z.enum(['VENDEDOR', 'GESTOR']);
export const origemSchema = z.enum(['INBOUND', 'OUTBOUND', 'INDICACAO', 'OUTRO']);
export const tipoAtividadeSchema = z.enum(['LIGACAO', 'REUNIAO', 'EMAIL', 'WHATSAPP', 'FOLLOW_UP', 'NOTA']);
export const papelContatoSchema = z.enum(['DECISOR', 'USUARIO', 'INFLUENCIADOR', 'COMPRADOR', 'OUTRO']);
export const motivoPerdaSchema = z.enum([
  'PRECO',
  'TIMING',
  'CONCORRENTE',
  'SEM_RESPOSTA',
  'SEM_ORCAMENTO',
  'SEM_FIT',
  'OUTRO',
]);
export const codigoAlertaSchema = z.enum([
  'CONCENTRADO',
  'TOPO_VAZIO',
  'NADA_MADURO',
  'PARADA',
  'SEM_PROXIMO_PASSO',
  'ATRASADA',
  'META_DESCOBERTA',
] as const satisfies readonly Alerta['codigo'][]);
export const severidadeSchema = z.enum(['aviso', 'critico']);

// ---------------------------------------------------------------------------
// Erros
// ---------------------------------------------------------------------------

/** Código de erro da API e o status HTTP correspondente. */
export const ERROS = {
  VALIDACAO: 400,
  ARQUIVO_INVALIDO: 400,
  NAO_AUTENTICADO: 401,
  NAO_ENCONTRADO: 404,
  CONFLITO: 409,
  PULO_NAO_CONFIRMADO: 409,
  OPORTUNIDADE_NAO_ABERTA: 409,
  OPORTUNIDADE_JA_ABERTA: 409,
  EMPRESA_COM_OPORTUNIDADES: 409,
  ERRO_INTERNO: 500,
} as const;
export type CodigoErro = keyof typeof ERROS;

export const codigoErroSchema = z.enum(Object.keys(ERROS) as [CodigoErro, ...CodigoErro[]]);
export const erroSchema = z.object({
  error: z.object({
    code: codigoErroSchema,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

// ---------------------------------------------------------------------------
// Totais e alertas
// ---------------------------------------------------------------------------

/** RN-09 e RN-10: só oportunidades ABERTA. */
export const resumoSchema = z.object({
  brutoCentavos: centavos,
  ponderadoCentavos: centavos,
  diferencaPct: percentual,
  qtdAbertas: contagem,
});

/** RN-11: sempre as 6 fases, na ordem de RN-01. */
export const totalFaseSchema = z.object({
  fase: faseSchema,
  qtd: contagem,
  brutoCentavos: centavos,
  ponderadoCentavos: centavos,
  pctDoBruto: percentual,
});

/** RN-12 */
export const totalMesSchema = z.object({
  mes: mesSchema,
  qtd: contagem,
  brutoCentavos: centavos,
  ponderadoCentavos: centavos,
  atrasado: z.boolean(),
});

/** RN-13 e RN-14. Com "time", a meta é a soma das metas do mês. */
export const forecastSchema = z.object({
  realizadoCentavos: centavos,
  ponderadoMesCentavos: centavos,
  forecastCentavos: centavos,
  metaCentavos: centavos.nullable(),
  coberturaPct: percentual.nullable(),
});

export const alertaSchema = z.object({
  codigo: codigoAlertaSchema,
  severidade: severidadeSchema,
  mensagem: z.string(),
  /** Os três campos abaixo só vêm nos alertas por oportunidade. */
  oportunidadeId: id.optional(),
  oportunidadeTitulo: z.string().optional(),
  empresaNome: z.string().optional(),
});

// ---------------------------------------------------------------------------
// Entidades
// ---------------------------------------------------------------------------

export const faseInfoSchema = z.object({
  fase: faseSchema,
  rotulo: z.string(),
  ordem: z.number().int().positive(),
  probabilidade: contagem,
});

export const usuarioSchema = z.object({
  id,
  nome: z.string(),
  email: z.string(),
  role: roleSchema,
  ativo: z.boolean(),
});

export const contatoSchema = z.object({
  id,
  empresaId: id,
  nome: z.string(),
  cargo: z.string().nullable(),
  email: z.string().nullable(),
  telefone: z.string().nullable(),
  papel: papelContatoSchema,
  createdAt: dataIso,
});

export const empresaSchema = z.object({
  id,
  nome: z.string(),
  segmento: z.string().nullable(),
  site: z.string().nullable(),
  criadoPorId: id,
  createdAt: dataIso,
  updatedAt: dataIso,
});

export const oportunidadeSchema = z.object({
  id,
  titulo: z.string(),
  empresaId: id,
  empresaNome: z.string(),
  ownerId: id,
  ownerNome: z.string(),
  valorCentavos: centavos,
  fase: faseSchema,
  /** Derivada da fase (RN-02). */
  probabilidade: contagem,
  /** RN-08. Calculado para qualquer status; só as ABERTA entram nos totais. */
  ponderadoCentavos: centavos,
  status: statusSchema,
  mesExpectativa: mesSchema,
  origem: origemSchema,
  indicadaPorEmpresaId: id.nullable(),
  indicadaPorEmpresaNome: z.string().nullable(),
  proximaAcao: z.string().nullable(),
  proximaAcaoEm: dataIso.nullable(),
  motivoPerda: motivoPerdaSchema.nullable(),
  detalhePerda: z.string().nullable(),
  valorFechadoCentavos: centavos.nullable(),
  fechadaEm: dataIso.nullable(),
  ultimaInteracaoEm: dataIso,
  createdAt: dataIso,
  updatedAt: dataIso,
  /** Alertas desta oportunidade (RN-23 a RN-25). Vazio se não estiver ABERTA. */
  alertas: z.array(alertaSchema),
});

export const historicoSchema = z.object({
  id,
  oportunidadeId: id,
  deFase: faseSchema.nullable(),
  paraFase: faseSchema.nullable(),
  deStatus: statusSchema.nullable(),
  paraStatus: statusSchema.nullable(),
  pulouFases: z.boolean(),
  userId: id,
  userNome: z.string(),
  em: dataIso,
});

export const atividadeSchema = z.object({
  id,
  oportunidadeId: id,
  userId: id,
  userNome: z.string(),
  tipo: tipoAtividadeSchema,
  descricao: z.string(),
  em: dataIso,
  createdAt: dataIso,
});

export const metaSchema = z.object({
  userId: id,
  userNome: z.string(),
  mes: mesSchema,
  valorCentavos: centavos,
});

// ---------------------------------------------------------------------------
// Parâmetros de caminho
// ---------------------------------------------------------------------------

export const idParamsSchema = z.object({ id });
export const mesParamsSchema = z.object({ mes: mesSchema });

// ---------------------------------------------------------------------------
// Empresas e contatos
// ---------------------------------------------------------------------------

export const empresasQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export const empresasRespostaSchema = z.object({
  itens: z.array(empresaSchema),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: contagem,
});
export const empresaCriarSchema = z.strictObject({
  nome: texto(200),
  segmento: texto(100).nullable().optional(),
  site: texto(300).nullable().optional(),
});
export const empresaEditarSchema = empresaCriarSchema.partial();
/** Oportunidades e totais respeitam o escopo de quem pede (RN-31). */
export const empresaDetalheSchema = empresaSchema.extend({
  oportunidades: z.array(oportunidadeSchema),
  totais: resumoSchema,
});

export const contatosRespostaSchema = z.object({ itens: z.array(contatoSchema) });
export const contatoCriarSchema = z.strictObject({
  nome: texto(200),
  cargo: texto(100).nullable().optional(),
  email: z.email().nullable().optional(),
  telefone: texto(40).nullable().optional(),
  papel: papelContatoSchema,
});
export const contatoEditarSchema = contatoCriarSchema.partial();

// ---------------------------------------------------------------------------
// Oportunidades
// ---------------------------------------------------------------------------

export const oportunidadesQuerySchema = z.object({
  status: statusSchema.optional(),
  fase: faseSchema.optional(),
  ownerId: id.optional(),
  mes: mesSchema.optional(),
  q: z.string().trim().max(200).optional(),
});
/** `resumo` e `porFase` consideram os itens ABERTA do resultado filtrado. */
export const oportunidadesRespostaSchema = z.object({
  itens: z.array(oportunidadeSchema),
  resumo: resumoSchema,
  porFase: z.array(totalFaseSchema).length(FASES.length),
});

export const oportunidadeCriarSchema = z.strictObject({
  titulo: texto(200),
  empresaId: id,
  valorCentavos: centavos,
  fase: faseSchema.optional(),
  mesExpectativa: mesSchema,
  origem: origemSchema.optional(),
  indicadaPorEmpresaId: id.nullable().optional(),
  proximaAcao: texto(500).nullable().optional(),
  proximaAcaoEm: dataIso.nullable().optional(),
});
/** Estrito: `fase`, `status` e `probabilidade` são rejeitados (RN-02). `ownerId` só para gestor (RN-32). */
export const oportunidadeEditarSchema = oportunidadeCriarSchema
  .omit({ fase: true })
  .partial()
  .extend({ ownerId: id.optional() });

export const moverFaseSchema = z.strictObject({ fase: faseSchema, confirmarPulo: z.boolean().optional() });
export const ganharSchema = z.strictObject({
  valorFechadoCentavos: centavos.optional(),
  fechadaEm: dataIso.optional(),
});
export const perderSchema = z
  .strictObject({ motivoPerda: motivoPerdaSchema, detalhePerda: z.string().trim().max(1000).optional() })
  .refine((d) => d.motivoPerda !== 'OUTRO' || !!d.detalhePerda, {
    path: ['detalhePerda'],
    message: 'Descreva o motivo da perda',
  });

export const historicoRespostaSchema = z.object({ itens: z.array(historicoSchema) });
export const atividadesRespostaSchema = z.object({ itens: z.array(atividadeSchema) });
export const atividadeCriarSchema = z.strictObject({
  tipo: tipoAtividadeSchema,
  descricao: texto(2000),
  em: dataIso,
  proximaAcao: texto(500).nullable().optional(),
  proximaAcaoEm: dataIso.nullable().optional(),
});

// ---------------------------------------------------------------------------
// Dashboard e ações de hoje
// ---------------------------------------------------------------------------

export const dashboardQuerySchema = z.object({ ownerId: id.optional(), mes: mesSchema.optional() });
export const linhaVendedorSchema = z.object({
  userId: id,
  nome: z.string(),
  resumo: resumoSchema,
  forecast: forecastSchema,
  qtdAlertasCriticos: contagem,
});
export const dashboardRespostaSchema = z.object({
  mes: mesSchema,
  resumo: resumoSchema,
  porFase: z.array(totalFaseSchema).length(FASES.length),
  porMes: z.array(totalMesSchema),
  forecast: forecastSchema,
  alertas: z.array(alertaSchema),
  /** Só para gestor olhando o time inteiro; nos demais casos, `null`. */
  porVendedor: z.array(linhaVendedorSchema).nullable(),
});

export const acoesHojeQuerySchema = z.object({ ownerId: id.optional() });
export const acoesHojeRespostaSchema = z.object({ itens: z.array(oportunidadeSchema) });

// ---------------------------------------------------------------------------
// Metas e meta reversa
// ---------------------------------------------------------------------------

export const metasQuerySchema = z.object({ ownerId: id.optional() });
export const metasRespostaSchema = z.object({
  mes: mesSchema,
  itens: z.array(metaSchema),
  /** Soma dos itens; `null` se não houver meta. */
  totalCentavos: centavos.nullable(),
});
export const metaDefinirSchema = z.strictObject({ userId: id, valorCentavos: centavos });

const taxa = z.number().int().min(1).max(100);
export const entradaMetaReversaSchema = z.strictObject({
  metaCentavos: centavos,
  ticketMedioCentavos: centavos.positive(),
  taxaPropostaVenda: taxa,
  taxaReuniaoProposta: taxa,
  taxaProspectReuniao: taxa,
});
export const metaReversaQuerySchema = z.object({ ownerId: id.optional(), mes: mesSchema.optional() });
export const metaReversaRespostaSchema = z.object({
  necessario: z.object({ vendas: contagem, propostas: contagem, reunioes: contagem, prospects: contagem }),
  atual: z.object({ prospects: contagem, reunioes: contagem, propostas: contagem, ganhasNoMes: contagem }),
  /** Necessário menos atual, com mínimo 0. `fechamentos` = vendas necessárias menos ganhas no mês. */
  lacuna: z.object({ prospects: contagem, reunioes: contagem, propostas: contagem, fechamentos: contagem }),
  taxasSugeridas: z.object({
    taxaPropostaVenda: taxa,
    taxaReuniaoProposta: taxa,
    taxaProspectReuniao: taxa,
    fonte: z.enum(['historico', 'padrao_livro']),
  }),
});

// ---------------------------------------------------------------------------
// CSV e usuários
// ---------------------------------------------------------------------------

export const CSV_TAMANHO_MAXIMO_BYTES = 5 * 1024 * 1024;
export const CSV_LINHAS_MAXIMO = 5000;

export const exportarQuerySchema = z.object({ ownerId: id.optional(), status: statusSchema.optional() });
export const csvSchema = z.string();
export const importarSchema = z.object({ arquivo: z.file().max(CSV_TAMANHO_MAXIMO_BYTES) });
export const importarRespostaSchema = z.object({
  criadas: contagem,
  erros: z.array(z.object({ linha: z.number().int().positive(), motivo: z.string() })),
});

export const usuariosRespostaSchema = z.object({ itens: z.array(usuarioSchema) });

const semConteudo = z.void();

// ---------------------------------------------------------------------------
// Rotas
// ---------------------------------------------------------------------------

export interface DefRota {
  metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  rota: string;
  descricao: string;
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
  /** Formato do corpo quando não é JSON. */
  corpo?: 'multipart';
  response: z.ZodType;
  /** Content-Type da resposta quando não é JSON. */
  tipoResposta?: 'text/csv';
  status: 200 | 201 | 204;
  /** Erros próprios da rota, além de VALIDACAO, NAO_AUTENTICADO e ERRO_INTERNO. */
  erros?: readonly CodigoErro[];
}

export const ROTAS = {
  'GET /api/fases': {
    metodo: 'GET',
    rota: '/api/fases',
    descricao: 'Fases do funil com rótulo, ordem e probabilidade (RN-01).',
    response: z.array(faseInfoSchema),
    status: 200,
  },
  'GET /api/empresas': {
    metodo: 'GET',
    rota: '/api/empresas',
    descricao: 'Lista paginada de empresas; `q` busca por nome, ignorando maiúsculas e acentos.',
    query: empresasQuerySchema,
    response: empresasRespostaSchema,
    status: 200,
  },
  'POST /api/empresas': {
    metodo: 'POST',
    rota: '/api/empresas',
    descricao: 'Cria uma empresa.',
    body: empresaCriarSchema,
    response: empresaSchema,
    status: 201,
  },
  'GET /api/empresas/:id': {
    metodo: 'GET',
    rota: '/api/empresas/:id',
    descricao: 'Detalhe da empresa com suas oportunidades e totais, no escopo do usuário.',
    params: idParamsSchema,
    response: empresaDetalheSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'PATCH /api/empresas/:id': {
    metodo: 'PATCH',
    rota: '/api/empresas/:id',
    descricao: 'Edita a empresa (criador ou gestor; para os demais, 404).',
    params: idParamsSchema,
    body: empresaEditarSchema,
    response: empresaSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'DELETE /api/empresas/:id': {
    metodo: 'DELETE',
    rota: '/api/empresas/:id',
    descricao: 'Exclui a empresa (criador ou gestor), se não houver oportunidades.',
    params: idParamsSchema,
    response: semConteudo,
    status: 204,
    erros: ['NAO_ENCONTRADO', 'EMPRESA_COM_OPORTUNIDADES'],
  },
  'GET /api/empresas/:id/contatos': {
    metodo: 'GET',
    rota: '/api/empresas/:id/contatos',
    descricao: 'Contatos da empresa.',
    params: idParamsSchema,
    response: contatosRespostaSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'POST /api/empresas/:id/contatos': {
    metodo: 'POST',
    rota: '/api/empresas/:id/contatos',
    descricao: 'Cria um contato na empresa (criador da empresa ou gestor; para os demais, 404).',
    params: idParamsSchema,
    body: contatoCriarSchema,
    response: contatoSchema,
    status: 201,
    erros: ['NAO_ENCONTRADO'],
  },
  'PATCH /api/contatos/:id': {
    metodo: 'PATCH',
    rota: '/api/contatos/:id',
    descricao: 'Edita um contato (RN-31).',
    params: idParamsSchema,
    body: contatoEditarSchema,
    response: contatoSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'DELETE /api/contatos/:id': {
    metodo: 'DELETE',
    rota: '/api/contatos/:id',
    descricao: 'Exclui um contato (RN-31).',
    params: idParamsSchema,
    response: semConteudo,
    status: 204,
    erros: ['NAO_ENCONTRADO'],
  },
  'GET /api/oportunidades': {
    metodo: 'GET',
    rota: '/api/oportunidades',
    descricao:
      'Lista (sem paginação) com totais. Sem `status`, traz todos. Gestor sem `ownerId` ou com "time" vê tudo; vendedor vê só as suas (RN-31/32).',
    query: oportunidadesQuerySchema,
    response: oportunidadesRespostaSchema,
    status: 200,
  },
  'POST /api/oportunidades': {
    metodo: 'POST',
    rota: '/api/oportunidades',
    descricao: 'Cria uma oportunidade do usuário logado (RN-27, RN-30).',
    body: oportunidadeCriarSchema,
    response: oportunidadeSchema,
    status: 201,
    erros: ['NAO_ENCONTRADO'],
  },
  'GET /api/oportunidades/:id': {
    metodo: 'GET',
    rota: '/api/oportunidades/:id',
    descricao: 'Detalhe da oportunidade.',
    params: idParamsSchema,
    response: oportunidadeSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'PATCH /api/oportunidades/:id': {
    metodo: 'PATCH',
    rota: '/api/oportunidades/:id',
    descricao:
      'Edita dados. Não aceita `fase`, `status` nem `probabilidade`. `ownerId` reatribui o dono: só gestor (vendedor recebe 404; dono inexistente ou inativo, 400).',
    params: idParamsSchema,
    body: oportunidadeEditarSchema,
    response: oportunidadeSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'DELETE /api/oportunidades/:id': {
    metodo: 'DELETE',
    rota: '/api/oportunidades/:id',
    descricao: 'Exclusão lógica (D12).',
    params: idParamsSchema,
    response: semConteudo,
    status: 204,
    erros: ['NAO_ENCONTRADO'],
  },
  'POST /api/oportunidades/:id/fase': {
    metodo: 'POST',
    rota: '/api/oportunidades/:id/fase',
    descricao: 'Muda a fase. Pular fases para frente exige `confirmarPulo: true` (RN-28, RN-30).',
    params: idParamsSchema,
    body: moverFaseSchema,
    response: oportunidadeSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO', 'PULO_NAO_CONFIRMADO', 'OPORTUNIDADE_NAO_ABERTA'],
  },
  'POST /api/oportunidades/:id/ganhar': {
    metodo: 'POST',
    rota: '/api/oportunidades/:id/ganhar',
    descricao: 'Marca como GANHA. Padrões: valor atual e agora (RN-04).',
    params: idParamsSchema,
    body: ganharSchema,
    response: oportunidadeSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO', 'OPORTUNIDADE_NAO_ABERTA'],
  },
  'POST /api/oportunidades/:id/perder': {
    metodo: 'POST',
    rota: '/api/oportunidades/:id/perder',
    descricao: 'Marca como PERDIDA. `detalhePerda` é obrigatório quando o motivo é OUTRO (RN-05).',
    params: idParamsSchema,
    body: perderSchema,
    response: oportunidadeSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO', 'OPORTUNIDADE_NAO_ABERTA'],
  },
  'POST /api/oportunidades/:id/reabrir': {
    metodo: 'POST',
    rota: '/api/oportunidades/:id/reabrir',
    descricao: 'Volta para ABERTA mantendo a fase (RN-06). Sem corpo.',
    params: idParamsSchema,
    response: oportunidadeSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO', 'OPORTUNIDADE_JA_ABERTA'],
  },
  'GET /api/oportunidades/:id/historico': {
    metodo: 'GET',
    rota: '/api/oportunidades/:id/historico',
    descricao: 'Histórico de fase e status, do mais recente para o mais antigo.',
    params: idParamsSchema,
    response: historicoRespostaSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'GET /api/oportunidades/:id/atividades': {
    metodo: 'GET',
    rota: '/api/oportunidades/:id/atividades',
    descricao: 'Atividades, da mais recente para a mais antiga.',
    params: idParamsSchema,
    response: atividadesRespostaSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'POST /api/oportunidades/:id/atividades': {
    metodo: 'POST',
    rota: '/api/oportunidades/:id/atividades',
    descricao: 'Registra atividade e, se informada, a próxima ação (RN-27).',
    params: idParamsSchema,
    body: atividadeCriarSchema,
    response: atividadeSchema,
    status: 201,
    erros: ['NAO_ENCONTRADO'],
  },
  'GET /api/dashboard': {
    metodo: 'GET',
    rota: '/api/dashboard',
    descricao:
      'Indicadores do funil. Sem `mes`, usa o mês atual. Gestor sem `ownerId` ou com "time" recebe o time e `porVendedor`.',
    query: dashboardQuerySchema,
    response: dashboardRespostaSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'GET /api/acoes-hoje': {
    metodo: 'GET',
    rota: '/api/acoes-hoje',
    descricao: 'Abertas com próxima ação até o fim de hoje e as sem próximo passo (RN-24), sem repetir.',
    query: acoesHojeQuerySchema,
    response: acoesHojeRespostaSchema,
    status: 200,
  },
  'GET /api/metas/:mes': {
    metodo: 'GET',
    rota: '/api/metas/:mes',
    descricao: 'Metas do mês. Vendedor vê a sua; gestor vê todas ou filtra por `ownerId`.',
    params: mesParamsSchema,
    query: metasQuerySchema,
    response: metasRespostaSchema,
    status: 200,
  },
  'PUT /api/metas/:mes': {
    metodo: 'PUT',
    rota: '/api/metas/:mes',
    descricao: 'Cria ou altera a meta. Só o gestor define a de outro usuário (vendedor recebe 404).',
    params: mesParamsSchema,
    body: metaDefinirSchema,
    response: metaSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'POST /api/meta-reversa': {
    metodo: 'POST',
    rota: '/api/meta-reversa',
    descricao:
      'Calcula a meta reversa (RN-15 a RN-18). Para só obter `taxasSugeridas`, envie `metaCentavos: 0`.',
    query: metaReversaQuerySchema,
    body: entradaMetaReversaSchema,
    response: metaReversaRespostaSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
  'GET /api/export/pipeline.csv': {
    metodo: 'GET',
    rota: '/api/export/pipeline.csv',
    descricao: 'CSV no formato da SPEC §6.5.',
    query: exportarQuerySchema,
    response: csvSchema,
    tipoResposta: 'text/csv',
    status: 200,
  },
  'POST /api/import/pipeline': {
    metodo: 'POST',
    rota: '/api/import/pipeline',
    descricao: 'Importa CSV (campo `arquivo`, até 5 MB e 5.000 linhas). Linhas inválidas vão para `erros`.',
    body: importarSchema,
    corpo: 'multipart',
    response: importarRespostaSchema,
    status: 200,
    erros: ['ARQUIVO_INVALIDO'],
  },
  'GET /api/usuarios': {
    metodo: 'GET',
    rota: '/api/usuarios',
    descricao: 'Usuários. Só gestor (vendedor recebe 404).',
    response: usuariosRespostaSchema,
    status: 200,
    erros: ['NAO_ENCONTRADO'],
  },
} as const satisfies Record<string, DefRota>;

export type ChaveRota = keyof typeof ROTAS;

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

export type ErroApi = z.infer<typeof erroSchema>;
export type FaseInfoDTO = z.infer<typeof faseInfoSchema>;
export type ResumoDTO = z.infer<typeof resumoSchema>;
export type TotalFaseDTO = z.infer<typeof totalFaseSchema>;
export type TotalMesDTO = z.infer<typeof totalMesSchema>;
export type ForecastDTO = z.infer<typeof forecastSchema>;
export type AlertaDTO = z.infer<typeof alertaSchema>;
export type UsuarioDTO = z.infer<typeof usuarioSchema>;
export type ContatoDTO = z.infer<typeof contatoSchema>;
export type EmpresaDTO = z.infer<typeof empresaSchema>;
export type EmpresaDetalheDTO = z.infer<typeof empresaDetalheSchema>;
export type OportunidadeDTO = z.infer<typeof oportunidadeSchema>;
export type HistoricoDTO = z.infer<typeof historicoSchema>;
export type AtividadeDTO = z.infer<typeof atividadeSchema>;
export type MetaDTO = z.infer<typeof metaSchema>;
export type LinhaVendedorDTO = z.infer<typeof linhaVendedorSchema>;

export type EmpresasResposta = z.infer<typeof empresasRespostaSchema>;
export type ContatosResposta = z.infer<typeof contatosRespostaSchema>;
export type OportunidadesResposta = z.infer<typeof oportunidadesRespostaSchema>;
export type HistoricoResposta = z.infer<typeof historicoRespostaSchema>;
export type AtividadesResposta = z.infer<typeof atividadesRespostaSchema>;
export type DashboardResposta = z.infer<typeof dashboardRespostaSchema>;
export type AcoesHojeResposta = z.infer<typeof acoesHojeRespostaSchema>;
export type MetasResposta = z.infer<typeof metasRespostaSchema>;
export type MetaReversaResposta = z.infer<typeof metaReversaRespostaSchema>;
export type ImportarResposta = z.infer<typeof importarRespostaSchema>;
export type UsuariosResposta = z.infer<typeof usuariosRespostaSchema>;

/** Entradas: o que o cliente envia (antes de defaults e coerções). */
export type EmpresasQuery = z.input<typeof empresasQuerySchema>;
export type EmpresaCriar = z.input<typeof empresaCriarSchema>;
export type EmpresaEditar = z.input<typeof empresaEditarSchema>;
export type ContatoCriar = z.input<typeof contatoCriarSchema>;
export type ContatoEditar = z.input<typeof contatoEditarSchema>;
export type OportunidadesQuery = z.input<typeof oportunidadesQuerySchema>;
export type OportunidadeCriar = z.input<typeof oportunidadeCriarSchema>;
export type OportunidadeEditar = z.input<typeof oportunidadeEditarSchema>;
export type MoverFase = z.input<typeof moverFaseSchema>;
export type Ganhar = z.input<typeof ganharSchema>;
export type Perder = z.input<typeof perderSchema>;
export type AtividadeCriar = z.input<typeof atividadeCriarSchema>;
export type DashboardQuery = z.input<typeof dashboardQuerySchema>;
export type AcoesHojeQuery = z.input<typeof acoesHojeQuerySchema>;
export type MetasQuery = z.input<typeof metasQuerySchema>;
export type MetaDefinir = z.input<typeof metaDefinirSchema>;
export type EntradaMetaReversaDTO = z.input<typeof entradaMetaReversaSchema>;
export type MetaReversaQuery = z.input<typeof metaReversaQuerySchema>;
export type ExportarQuery = z.input<typeof exportarQuerySchema>;
