/**
 * Oportunidades com escopo de dono (SPEC §9 T2.2). Toda função devolve `null`/`false` para o que
 * não existe, foi excluído ou é de outro dono (RN-33). Mudanças de fase e status gravam o
 * HistoricoFase na mesma transação (RN-27, RN-30). Cálculos ficam em `src/domain`.
 */
import { camposDeReabertura, validarMudancaFase } from '../../domain/transicoes';
import type { Fase } from '../../domain/fases';
import type { OportunidadeCalc, Status } from '../../domain/tipos';
import type { Prisma } from '../../generated/prisma/client';
import type { MotivoPerda, Origem } from '../../generated/prisma/enums';
import { db } from '../db';
import { escopoOportunidades, registrarHistorico, type Ctx } from './historico';

export type { Ctx };

/** Os códigos são os do contrato (`ERROS`), para a API responder sem tradução. */
export class ErroRepositorio extends Error {
  constructor(
    readonly codigo: 'VALIDACAO' | 'OPORTUNIDADE_NAO_ABERTA' | 'OPORTUNIDADE_JA_ABERTA',
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroRepositorio';
  }
}

/** BigInt do banco para `number` (RN-07). */
export function centavosDoBanco(valor: bigint): number {
  const n = Number(valor);
  if (!Number.isSafeInteger(n)) throw new RangeError(`Valor acima do limite seguro: ${valor}`);
  return n;
}

export function centavosParaBanco(valor: number): bigint {
  if (!Number.isSafeInteger(valor) || valor < 0) {
    throw new ErroRepositorio('VALIDACAO', 'Informe o valor em centavos, inteiro e não negativo.');
  }
  return BigInt(valor);
}

export interface OportunidadeRegistro {
  id: string;
  titulo: string;
  empresaId: string;
  empresaNome: string;
  ownerId: string;
  ownerNome: string;
  valorCentavos: number;
  fase: Fase;
  status: Status;
  mesExpectativa: string;
  origem: Origem;
  indicadaPorEmpresaId: string | null;
  indicadaPorEmpresaNome: string | null;
  proximaAcao: string | null;
  proximaAcaoEm: Date | null;
  motivoPerda: MotivoPerda | null;
  detalhePerda: string | null;
  valorFechadoCentavos: number | null;
  fechadaEm: Date | null;
  ultimaInteracaoEm: Date;
  createdAt: Date;
  updatedAt: Date;
}

export function paraCalc(o: OportunidadeRegistro): OportunidadeCalc {
  return {
    id: o.id,
    valorCentavos: o.valorCentavos,
    fase: o.fase,
    status: o.status,
    mesExpectativa: o.mesExpectativa,
    valorFechadoCentavos: o.valorFechadoCentavos,
    fechadaEm: o.fechadaEm,
    proximaAcaoEm: o.proximaAcaoEm,
    ultimaInteracaoEm: o.ultimaInteracaoEm,
    ownerId: o.ownerId,
  };
}

const CONSULTA = {
  include: { empresa: { select: { nome: true } }, owner: { select: { nome: true } } },
  omit: { deletedAt: true },
} as const;

type Linha = Prisma.OportunidadeGetPayload<typeof CONSULTA>;

async function paraRegistros(
  cliente: Prisma.TransactionClient,
  linhas: Linha[],
): Promise<OportunidadeRegistro[]> {
  // `indicadaPorEmpresaId` não tem relação no schema: os nomes vêm numa segunda consulta.
  const ids = [...new Set(linhas.flatMap((l) => l.indicadaPorEmpresaId ?? []))];
  const indicadoras = ids.length
    ? await cliente.empresa.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } })
    : [];
  const nomes = new Map(indicadoras.map((e) => [e.id, e.nome]));
  return linhas.map(({ empresa, owner, ...l }) => ({
    ...l,
    empresaNome: empresa.nome,
    ownerNome: owner.nome,
    indicadaPorEmpresaNome: (l.indicadaPorEmpresaId && nomes.get(l.indicadaPorEmpresaId)) || null,
    valorCentavos: centavosDoBanco(l.valorCentavos),
    valorFechadoCentavos: l.valorFechadoCentavos === null ? null : centavosDoBanco(l.valorFechadoCentavos),
  }));
}

async function carregar(cliente: Prisma.TransactionClient, id: string): Promise<OportunidadeRegistro> {
  const linha = await cliente.oportunidade.findUniqueOrThrow({ where: { id }, ...CONSULTA });
  return (await paraRegistros(cliente, [linha]))[0];
}

async function listar(where: Prisma.OportunidadeWhereInput): Promise<OportunidadeRegistro[]> {
  const linhas = await db.oportunidade.findMany({
    where,
    ...CONSULTA,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  });
  return paraRegistros(db, linhas);
}

export interface FiltrosOportunidades {
  status?: Status;
  fase?: Fase;
  /** Só vale para gestor; "time" ou ausente = todos. */
  ownerId?: string;
  empresaId?: string;
  mes?: string;
  /** Trecho do título ou do nome da empresa, sem diferenciar maiúsculas e acentos. */
  q?: string;
}

const semAcentos = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export async function listarOportunidades(
  ctx: Ctx,
  filtros: FiltrosOportunidades = {},
): Promise<OportunidadeRegistro[]> {
  const { status, fase, ownerId, empresaId, mes, q } = filtros;
  const itens = await listar({
    ...escopoOportunidades(ctx, ownerId),
    status,
    fase,
    empresaId,
    mesExpectativa: mes,
  });
  const busca = semAcentos(q?.trim() ?? '');
  if (!busca) return itens;
  // Filtro em memória: ignorar acentos no Postgres pediria extensão (migração), e a lista não é paginada.
  return itens.filter(
    (o) => semAcentos(o.titulo).includes(busca) || semAcentos(o.empresaNome).includes(busca),
  );
}

/** ABERTA e GANHA do escopo: o que o dashboard, os alertas e a meta reversa consomem. */
export async function listarParaDashboard(
  ctx: Ctx,
  filtros: { ownerId?: string } = {},
): Promise<OportunidadeRegistro[]> {
  return listar({ ...escopoOportunidades(ctx, filtros.ownerId), status: { in: ['ABERTA', 'GANHA'] } });
}

export async function buscarOportunidade(ctx: Ctx, id: string): Promise<OportunidadeRegistro | null> {
  const linha = await db.oportunidade.findFirst({
    where: { id, ...escopoOportunidades(ctx) },
    ...CONSULTA,
  });
  return linha ? (await paraRegistros(db, [linha]))[0] : null;
}

export interface NovaOportunidade {
  titulo: string;
  empresaId: string;
  valorCentavos: number;
  fase?: Fase;
  mesExpectativa: string;
  origem?: Origem;
  indicadaPorEmpresaId?: string | null;
  proximaAcao?: string | null;
  proximaAcaoEm?: Date | null;
}

async function empresasExistem(
  tx: Prisma.TransactionClient,
  ids: Array<string | null | undefined>,
): Promise<boolean> {
  const unicos = [...new Set(ids.filter((id) => typeof id === 'string'))];
  return (await tx.empresa.count({ where: { id: { in: unicos } } })) === unicos.length;
}

/** O dono é quem cria. Devolve `null` se a empresa (ou a que indicou) não existe. */
export async function criarOportunidade(
  ctx: Ctx,
  dados: NovaOportunidade,
  agora: Date = new Date(),
): Promise<OportunidadeRegistro | null> {
  const valorCentavos = centavosParaBanco(dados.valorCentavos);
  return db.$transaction(async (tx) => {
    if (!(await empresasExistem(tx, [dados.empresaId, dados.indicadaPorEmpresaId]))) return null;
    const fase = dados.fase ?? 'PROSPECCAO';
    const { id } = await tx.oportunidade.create({
      data: {
        titulo: dados.titulo,
        empresaId: dados.empresaId,
        ownerId: ctx.userId,
        valorCentavos,
        fase,
        mesExpectativa: dados.mesExpectativa,
        origem: dados.origem,
        indicadaPorEmpresaId: dados.indicadaPorEmpresaId,
        proximaAcao: dados.proximaAcao,
        proximaAcaoEm: dados.proximaAcaoEm,
        ultimaInteracaoEm: agora,
        createdAt: agora,
      },
    });
    await registrarHistorico(tx, {
      oportunidadeId: id,
      paraFase: fase,
      paraStatus: 'ABERTA',
      userId: ctx.userId,
      em: agora,
    });
    return carregar(tx, id);
  });
}

type Atual = Prisma.OportunidadeGetPayload<object>;

/**
 * Trava a linha e só então lê, para que duas mudanças simultâneas não partam do mesmo estado.
 * `null` se não houver oportunidade no escopo ou se `aplicar` devolver `false`.
 */
async function alterar(
  ctx: Ctx,
  id: string,
  aplicar: (tx: Prisma.TransactionClient, atual: Atual, em: Date) => Promise<boolean | void>,
  agora?: Date,
): Promise<OportunidadeRegistro | null> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Oportunidade" WHERE id = ${id} FOR UPDATE`;
    const atual = await tx.oportunidade.findFirst({ where: { id, ...escopoOportunidades(ctx) } });
    if (!atual) return null;
    if ((await aplicar(tx, atual, agora ?? new Date())) === false) return null;
    return carregar(tx, id);
  });
}

function exigirAberta(o: Atual): void {
  if (o.status !== 'ABERTA') {
    throw new ErroRepositorio('OPORTUNIDADE_NAO_ABERTA', 'A oportunidade não está aberta.');
  }
}

/** Sem `fase` nem `status`. `ownerId` é só para gestor. */
export type EdicaoOportunidade = Partial<Omit<NovaOportunidade, 'fase'>> & { ownerId?: string };

/**
 * Edita os dados. Não mexe em `ultimaInteracaoEm` (RN-27) nem no histórico.
 * `null` também para empresa inexistente ou vendedor tentando mudar o dono.
 */
export async function editarOportunidade(
  ctx: Ctx,
  id: string,
  dados: EdicaoOportunidade,
): Promise<OportunidadeRegistro | null> {
  if (dados.ownerId !== undefined && ctx.role !== 'GESTOR') return null;
  const valorCentavos =
    dados.valorCentavos === undefined ? undefined : centavosParaBanco(dados.valorCentavos);
  return alterar(ctx, id, async (tx) => {
    if (!(await empresasExistem(tx, [dados.empresaId, dados.indicadaPorEmpresaId]))) return false;
    if (
      dados.ownerId !== undefined &&
      !(await tx.user.count({ where: { id: dados.ownerId, ativo: true } }))
    ) {
      throw new ErroRepositorio('VALIDACAO', 'O novo dono não existe ou está inativo.');
    }
    // Campo a campo: um objeto espalhado deixaria `fase` ou `status` passarem.
    await tx.oportunidade.update({
      where: { id },
      data: {
        titulo: dados.titulo,
        empresaId: dados.empresaId,
        ownerId: dados.ownerId,
        valorCentavos,
        mesExpectativa: dados.mesExpectativa,
        origem: dados.origem,
        indicadaPorEmpresaId: dados.indicadaPorEmpresaId,
        proximaAcao: dados.proximaAcao,
        proximaAcaoEm: dados.proximaAcaoEm,
      },
    });
  });
}

/** RN-32: só gestor. */
export function reatribuirDono(ctx: Ctx, id: string, ownerId: string): Promise<OportunidadeRegistro | null> {
  return editarOportunidade(ctx, id, { ownerId });
}

/** Exclusão lógica (D12). */
export async function excluirOportunidade(ctx: Ctx, id: string, agora: Date = new Date()): Promise<boolean> {
  const { count } = await db.oportunidade.updateMany({
    where: { id, ...escopoOportunidades(ctx) },
    data: { deletedAt: agora },
  });
  return count === 1;
}

/**
 * RN-28: a confirmação do pulo é conferida por quem chama, em `conferir` (roda com a linha travada;
 * se lançar, nada muda); aqui só fica registrada.
 * Mover para a fase atual não muda nada e não gera histórico.
 */
export async function moverFase(
  ctx: Ctx,
  id: string,
  fase: Fase,
  agora?: Date,
  conferir?: (faseAtual: Fase) => void,
): Promise<OportunidadeRegistro | null> {
  return alterar(
    ctx,
    id,
    async (tx, atual, em) => {
      exigirAberta(atual);
      conferir?.(atual.fase);
      if (atual.fase === fase) return;
      await tx.oportunidade.update({ where: { id }, data: { fase, ultimaInteracaoEm: em } });
      await registrarHistorico(tx, {
        oportunidadeId: id,
        deFase: atual.fase,
        paraFase: fase,
        deStatus: atual.status,
        paraStatus: atual.status,
        pulouFases: validarMudancaFase(atual.fase, fase).pulouFases,
        userId: ctx.userId,
        em,
      });
    },
    agora,
  );
}

async function mudarStatus(
  tx: Prisma.TransactionClient,
  ctx: Ctx,
  atual: Atual,
  dados: Prisma.OportunidadeUpdateInput & { status: Status },
  agora: Date,
): Promise<void> {
  await tx.oportunidade.update({ where: { id: atual.id }, data: { ...dados, ultimaInteracaoEm: agora } });
  await registrarHistorico(tx, {
    oportunidadeId: atual.id,
    deFase: atual.fase,
    paraFase: atual.fase,
    deStatus: atual.status,
    paraStatus: dados.status,
    userId: ctx.userId,
    em: agora,
  });
}

/** RN-04: sem `valorFechadoCentavos` vale o valor atual; sem `fechadaEm`, agora. */
export async function ganharOportunidade(
  ctx: Ctx,
  id: string,
  dados: { valorFechadoCentavos?: number; fechadaEm?: Date } = {},
  agora?: Date,
): Promise<OportunidadeRegistro | null> {
  const informado =
    dados.valorFechadoCentavos === undefined ? undefined : centavosParaBanco(dados.valorFechadoCentavos);
  return alterar(
    ctx,
    id,
    async (tx, atual, em) => {
      exigirAberta(atual);
      await mudarStatus(
        tx,
        ctx,
        atual,
        {
          status: 'GANHA',
          valorFechadoCentavos: informado ?? atual.valorCentavos,
          fechadaEm: dados.fechadaEm ?? em,
        },
        em,
      );
    },
    agora,
  );
}

/** RN-05: validar motivo e detalhe é de quem chama (`validarPerda`). */
export async function perderOportunidade(
  ctx: Ctx,
  id: string,
  dados: { motivoPerda: MotivoPerda; detalhePerda?: string | null },
  agora?: Date,
): Promise<OportunidadeRegistro | null> {
  return alterar(
    ctx,
    id,
    async (tx, atual, em) => {
      exigirAberta(atual);
      await mudarStatus(
        tx,
        ctx,
        atual,
        { status: 'PERDIDA', motivoPerda: dados.motivoPerda, detalhePerda: dados.detalhePerda ?? null },
        em,
      );
    },
    agora,
  );
}

/** RN-06. */
export async function reabrirOportunidade(
  ctx: Ctx,
  id: string,
  agora?: Date,
): Promise<OportunidadeRegistro | null> {
  return alterar(
    ctx,
    id,
    async (tx, atual, em) => {
      if (atual.status === 'ABERTA') {
        throw new ErroRepositorio('OPORTUNIDADE_JA_ABERTA', 'A oportunidade já está aberta.');
      }
      await mudarStatus(tx, ctx, atual, camposDeReabertura(), em);
    },
    agora,
  );
}
