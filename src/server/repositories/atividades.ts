/** Atividades de uma oportunidade, sempre no escopo de quem pede (RN-27, RN-31). */
import type { Prisma } from '../../generated/prisma/client';
import type { TipoAtividade } from '../../generated/prisma/enums';
import { db } from '../db';
import { escopoOportunidades, nomesDeUsuarios, type Ctx } from './historico';

export interface NovaAtividade {
  tipo: TipoAtividade;
  descricao: string;
  em: Date;
  /** `undefined` mantém o que está na oportunidade; `null` limpa. */
  proximaAcao?: string | null;
  proximaAcaoEm?: Date | null;
}

export type AtividadeRegistro = Prisma.AtividadeGetPayload<object> & { userNome: string };

async function comNomes(linhas: Prisma.AtividadeGetPayload<object>[]): Promise<AtividadeRegistro[]> {
  const nomes = await nomesDeUsuarios(linhas.map((a) => a.userId));
  return linhas.map((a) => ({ ...a, userNome: nomes.get(a.userId) ?? '' }));
}

/**
 * Grava a atividade e atualiza `ultimaInteracaoEm` (o momento do registro, não o `em` informado)
 * e a próxima ação. `null` se a oportunidade não existe no escopo.
 */
export async function registrarAtividade(
  ctx: Ctx,
  oportunidadeId: string,
  dados: NovaAtividade,
  agora: Date = new Date(),
): Promise<AtividadeRegistro | null> {
  const atividade = await db.$transaction(async (tx) => {
    const { count } = await tx.oportunidade.updateMany({
      where: { id: oportunidadeId, ...escopoOportunidades(ctx) },
      data: {
        ultimaInteracaoEm: agora,
        proximaAcao: dados.proximaAcao,
        proximaAcaoEm: dados.proximaAcaoEm,
      },
    });
    if (count === 0) return null;
    return tx.atividade.create({
      data: {
        oportunidadeId,
        userId: ctx.userId,
        tipo: dados.tipo,
        descricao: dados.descricao,
        em: dados.em,
        createdAt: agora,
      },
    });
  });
  return atividade ? (await comNomes([atividade]))[0] : null;
}

/** Da mais recente para a mais antiga; `null` se a oportunidade não existe no escopo. */
export async function listarAtividades(
  ctx: Ctx,
  oportunidadeId: string,
): Promise<AtividadeRegistro[] | null> {
  const oportunidade = await db.oportunidade.findFirst({
    where: { id: oportunidadeId, ...escopoOportunidades(ctx) },
    select: { atividades: { orderBy: [{ em: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }] } },
  });
  return oportunidade ? comNomes(oportunidade.atividades) : null;
}
