/**
 * Cliente HTTP do navegador, tipado com os contratos (SPEC §6.4). Só tipos são importados dos
 * contratos: nada de zod nem de código de servidor vai para o bundle por causa deste arquivo.
 *
 * Toda falha vira `ApiError` com `code`. Resposta 401 também leva o usuário para /login.
 */
import type * as C from '@/contracts/api';

export type CodigoApi = C.CodigoErro | 'FALHA_DE_REDE';

export interface ErroDeCampo {
  /** Nome do campo no corpo ou na query; vazio = o corpo inteiro. */
  campo: string;
  mensagem: string;
}

export class ApiError extends Error {
  constructor(
    readonly code: CodigoApi,
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Erros por campo de uma resposta VALIDACAO (vazio nos demais casos). */
  get campos(): ErroDeCampo[] {
    return this.code === 'VALIDACAO' && Array.isArray(this.details) ? (this.details as ErroDeCampo[]) : [];
  }
}

/** Mensagem em pt-BR para qualquer erro capturado. */
export function mensagemDeErro(erro: unknown): string {
  return erro instanceof ApiError ? erro.message : 'Algo deu errado. Tente novamente.';
}

type Query = Record<string, string | number | null | undefined>;

/** Parâmetros vazios são omitidos. */
export function montarUrl(caminho: string, query: Query = {}): string {
  const p = new URLSearchParams();
  for (const [chave, valor] of Object.entries(query)) {
    if (valor !== undefined && valor !== null && valor !== '') p.set(chave, String(valor));
  }
  const texto = p.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}

async function chamar<T>(metodo: string, url: string, corpo?: unknown): Promise<T> {
  const multipart = corpo instanceof FormData;
  let resposta: Response;
  try {
    resposta = await fetch(url, {
      method: metodo,
      headers: corpo === undefined || multipart ? undefined : { 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : multipart ? corpo : JSON.stringify(corpo),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('FALHA_DE_REDE', 'Sem conexão com o servidor. Tente novamente.', 0);
  }

  if (resposta.ok) return (resposta.status === 204 ? undefined : await resposta.json()) as T;

  const erro = ((await resposta.json().catch(() => null)) as C.ErroApi | null)?.error;
  if (resposta.status === 401 && typeof window !== 'undefined') {
    const volta = `${window.location.pathname}${window.location.search}`;
    window.location.assign(montarUrl('/login', { callbackUrl: volta }));
  }
  throw new ApiError(
    erro?.code ?? 'ERRO_INTERNO',
    erro?.message ?? 'Erro interno. Tente novamente.',
    resposta.status,
    erro?.details,
  );
}

const get = <T>(caminho: string, query?: Query) => chamar<T>('GET', montarUrl(caminho, query));
const e = encodeURIComponent;
const opp = (id: string) => `/api/oportunidades/${e(id)}`;

export const api = {
  fases: () => get<C.FaseInfoDTO[]>('/api/fases'),

  empresas: {
    listar: (query: C.EmpresasQuery = {}) => get<C.EmpresasResposta>('/api/empresas', query as Query),
    obter: (id: string) => get<C.EmpresaDetalheDTO>(`/api/empresas/${e(id)}`),
    criar: (dados: C.EmpresaCriar) => chamar<C.EmpresaDTO>('POST', '/api/empresas', dados),
    editar: (id: string, dados: C.EmpresaEditar) => chamar<C.EmpresaDTO>('PATCH', `/api/empresas/${e(id)}`, dados),
    excluir: (id: string) => chamar<void>('DELETE', `/api/empresas/${e(id)}`),
  },

  contatos: {
    listar: (empresaId: string) => get<C.ContatosResposta>(`/api/empresas/${e(empresaId)}/contatos`),
    criar: (empresaId: string, dados: C.ContatoCriar) =>
      chamar<C.ContatoDTO>('POST', `/api/empresas/${e(empresaId)}/contatos`, dados),
    editar: (id: string, dados: C.ContatoEditar) => chamar<C.ContatoDTO>('PATCH', `/api/contatos/${e(id)}`, dados),
    excluir: (id: string) => chamar<void>('DELETE', `/api/contatos/${e(id)}`),
  },

  oportunidades: {
    listar: (query: C.OportunidadesQuery = {}) => get<C.OportunidadesResposta>('/api/oportunidades', query as Query),
    obter: (id: string) => get<C.OportunidadeDTO>(opp(id)),
    criar: (dados: C.OportunidadeCriar) => chamar<C.OportunidadeDTO>('POST', '/api/oportunidades', dados),
    editar: (id: string, dados: C.OportunidadeEditar) => chamar<C.OportunidadeDTO>('PATCH', opp(id), dados),
    excluir: (id: string) => chamar<void>('DELETE', opp(id)),
    moverFase: (id: string, dados: C.MoverFase) => chamar<C.OportunidadeDTO>('POST', `${opp(id)}/fase`, dados),
    ganhar: (id: string, dados: C.Ganhar = {}) => chamar<C.OportunidadeDTO>('POST', `${opp(id)}/ganhar`, dados),
    perder: (id: string, dados: C.Perder) => chamar<C.OportunidadeDTO>('POST', `${opp(id)}/perder`, dados),
    reabrir: (id: string) => chamar<C.OportunidadeDTO>('POST', `${opp(id)}/reabrir`),
    historico: (id: string) => get<C.HistoricoResposta>(`${opp(id)}/historico`),
    atividades: (id: string) => get<C.AtividadesResposta>(`${opp(id)}/atividades`),
    registrarAtividade: (id: string, dados: C.AtividadeCriar) =>
      chamar<C.AtividadeDTO>('POST', `${opp(id)}/atividades`, dados),
  },

  dashboard: (query: C.DashboardQuery = {}) => get<C.DashboardResposta>('/api/dashboard', query as Query),
  acoesHoje: (query: C.AcoesHojeQuery = {}) => get<C.AcoesHojeResposta>('/api/acoes-hoje', query as Query),

  metas: {
    listar: (mes: string, query: C.MetasQuery = {}) => get<C.MetasResposta>(`/api/metas/${e(mes)}`, query as Query),
    definir: (mes: string, dados: C.MetaDefinir) => chamar<C.MetaDTO>('PUT', `/api/metas/${e(mes)}`, dados),
  },

  metaReversa: (entrada: C.EntradaMetaReversaDTO, query: C.MetaReversaQuery = {}) =>
    chamar<C.MetaReversaResposta>('POST', montarUrl('/api/meta-reversa', query as Query), entrada),

  csv: {
    /** Use como `href` de um link de download. */
    urlExportar: (query: C.ExportarQuery = {}) => montarUrl('/api/export/pipeline.csv', query as Query),
    importar: (arquivo: File) => {
      const form = new FormData();
      form.set('arquivo', arquivo);
      return chamar<C.ImportarResposta>('POST', '/api/import/pipeline', form);
    },
  },

  usuarios: () => get<C.UsuariosResposta>('/api/usuarios'),
};
