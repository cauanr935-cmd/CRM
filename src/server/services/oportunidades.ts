/**
 * Oportunidades, histórico, atividades e ações de hoje. A entrada já chega validada pelo schema do
 * contrato; a saída é o DTO do contrato. Fora do escopo ou inexistente = `NAO_ENCONTRADO` (RN-33).
 */
import 'server-only';
import type {
  AcoesHojeQuery,
  AcoesHojeResposta,
  AtividadeCriar,
  AtividadeDTO,
  AtividadesResposta,
  Ganhar,
  HistoricoResposta,
  MoverFase,
  OportunidadeCriar,
  OportunidadeDTO,
  OportunidadeEditar,
  OportunidadesQuery,
  OportunidadesResposta,
  Perder,
} from '../../contracts/api';
import { porFase, resumoPipeline } from '../../domain/calculos';
import { validarGanho, validarMudancaFase, validarPerda } from '../../domain/transicoes';
import type { Result } from '../../domain/tipos';
import { listarAtividades as buscarAtividades, registrarAtividade } from '../repositories/atividades';
import { listarHistorico as buscarHistorico } from '../repositories/historico';
import * as repo from '../repositories/oportunidades';
import { oportunidadeDTO, oportunidadesDTO } from './dto';
import { ErroServico, naoEncontrado } from './erros';
import { ctxDe, type Ator } from './escopo';
import { agoraDoSistema, fimDoDia } from './relogio';

function existente<T>(valor: T | null): T {
  if (valor === null) throw naoEncontrado();
  return valor;
}

/** Texto ISO para `Date`, preservando `undefined` (não mexe) e `null` (limpa). */
function data(valor: string): Date;
function data(valor: string | null | undefined): Date | null | undefined;
function data(valor: string | null | undefined): Date | null | undefined {
  return typeof valor === 'string' ? new Date(valor) : valor;
}

function exigirValido(resultado: Result): void {
  if (!resultado.ok) throw new ErroServico('VALIDACAO', resultado.erros[0]?.mensagem, resultado.erros);
}

/** `resumo` e `porFase` saem dos itens ABERTA do resultado filtrado. */
export async function listarOportunidades(
  ator: Ator,
  query: OportunidadesQuery = {},
  agora: Date = agoraDoSistema(),
): Promise<OportunidadesResposta> {
  const registros = await repo.listarOportunidades(ctxDe(ator), query);
  const calc = registros.map(repo.paraCalc);
  return {
    itens: oportunidadesDTO(registros, agora),
    resumo: resumoPipeline(calc),
    porFase: porFase(calc),
  };
}

export async function obterOportunidade(
  ator: Ator,
  id: string,
  agora: Date = agoraDoSistema(),
): Promise<OportunidadeDTO> {
  return oportunidadeDTO(existente(await repo.buscarOportunidade(ctxDe(ator), id)), agora);
}

export async function criarOportunidade(
  ator: Ator,
  dados: OportunidadeCriar,
  agora: Date = agoraDoSistema(),
): Promise<OportunidadeDTO> {
  const registro = await repo.criarOportunidade(
    ctxDe(ator),
    { ...dados, proximaAcaoEm: data(dados.proximaAcaoEm) },
    agora,
  );
  return oportunidadeDTO(existente(registro), agora);
}

export async function editarOportunidade(
  ator: Ator,
  id: string,
  dados: OportunidadeEditar,
  agora: Date = agoraDoSistema(),
): Promise<OportunidadeDTO> {
  const registro = await repo.editarOportunidade(ctxDe(ator), id, {
    ...dados,
    proximaAcaoEm: data(dados.proximaAcaoEm),
  });
  return oportunidadeDTO(existente(registro), agora);
}

export async function excluirOportunidade(
  ator: Ator,
  id: string,
  agora: Date = agoraDoSistema(),
): Promise<void> {
  if (!(await repo.excluirOportunidade(ctxDe(ator), id, agora))) throw naoEncontrado();
}

/** RN-28: sem `confirmarPulo`, avançar mais de uma fase dá `PULO_NAO_CONFIRMADO`. */
export async function moverFase(
  ator: Ator,
  id: string,
  { fase, confirmarPulo }: MoverFase,
  agora: Date = agoraDoSistema(),
): Promise<OportunidadeDTO> {
  const registro = await repo.moverFase(ctxDe(ator), id, fase, agora, (atual) => {
    if (!confirmarPulo && validarMudancaFase(atual, fase).pulouFases) {
      throw new ErroServico('PULO_NAO_CONFIRMADO', undefined, { de: atual, para: fase });
    }
  });
  return oportunidadeDTO(existente(registro), agora);
}

export async function ganharOportunidade(
  ator: Ator,
  id: string,
  dados: Ganhar = {},
  agora: Date = agoraDoSistema(),
): Promise<OportunidadeDTO> {
  exigirValido(validarGanho(dados));
  const registro = await repo.ganharOportunidade(
    ctxDe(ator),
    id,
    {
      valorFechadoCentavos: dados.valorFechadoCentavos,
      fechadaEm: dados.fechadaEm === undefined ? undefined : data(dados.fechadaEm),
    },
    agora,
  );
  return oportunidadeDTO(existente(registro), agora);
}

export async function perderOportunidade(
  ator: Ator,
  id: string,
  dados: Perder,
  agora: Date = agoraDoSistema(),
): Promise<OportunidadeDTO> {
  exigirValido(validarPerda(dados));
  const registro = await repo.perderOportunidade(ctxDe(ator), id, dados, agora);
  return oportunidadeDTO(existente(registro), agora);
}

export async function reabrirOportunidade(
  ator: Ator,
  id: string,
  agora: Date = agoraDoSistema(),
): Promise<OportunidadeDTO> {
  return oportunidadeDTO(existente(await repo.reabrirOportunidade(ctxDe(ator), id, agora)), agora);
}

export async function listarHistorico(ator: Ator, id: string): Promise<HistoricoResposta> {
  const linhas = existente(await buscarHistorico(ctxDe(ator), id));
  return { itens: linhas.map((h) => ({ ...h, em: h.em.toISOString() })) };
}

type RegistroDeAtividade = NonNullable<Awaited<ReturnType<typeof registrarAtividade>>>;

function atividadeDTO(a: RegistroDeAtividade): AtividadeDTO {
  return { ...a, em: a.em.toISOString(), createdAt: a.createdAt.toISOString() };
}

export async function listarAtividades(ator: Ator, id: string): Promise<AtividadesResposta> {
  return { itens: existente(await buscarAtividades(ctxDe(ator), id)).map(atividadeDTO) };
}

/** RN-27. `proximaAcao`/`proximaAcaoEm` ausentes mantêm o que está; `null` limpa. */
export async function criarAtividade(
  ator: Ator,
  id: string,
  dados: AtividadeCriar,
  agora: Date = agoraDoSistema(),
): Promise<AtividadeDTO> {
  const registro = await registrarAtividade(
    ctxDe(ator),
    id,
    { ...dados, em: data(dados.em), proximaAcaoEm: data(dados.proximaAcaoEm) },
    agora,
  );
  return atividadeDTO(existente(registro));
}

/**
 * Abertas com próxima ação até o fim de hoje (inclui as vencidas) e as com SEM_PROXIMO_PASSO.
 * Primeiro as sem data, depois da mais antiga para a mais nova.
 */
export async function listarAcoesHoje(
  ator: Ator,
  query: AcoesHojeQuery = {},
  agora: Date = agoraDoSistema(),
): Promise<AcoesHojeResposta> {
  const registros = await repo.listarOportunidades(ctxDe(ator), {
    status: 'ABERTA',
    ownerId: query.ownerId,
  });
  const limite = fimDoDia(agora).getTime();
  const instante = (o: OportunidadeDTO) => (o.proximaAcaoEm ? Date.parse(o.proximaAcaoEm) : 0);
  const itens = oportunidadesDTO(registros, agora)
    .filter(
      (o) =>
        (o.proximaAcaoEm !== null && instante(o) <= limite) ||
        o.alertas.some((a) => a.codigo === 'SEM_PROXIMO_PASSO'),
    )
    .sort((a, b) => instante(a) - instante(b));
  return { itens };
}
