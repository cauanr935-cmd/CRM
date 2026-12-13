/**
 * HistoricoFase (RN-18, RN-30) e o escopo de dono (RN-31/32), que os outros repositórios reutilizam.
 * Fica aqui, e não em oportunidades.ts, para não haver importação circular.
 */
import { OWNER_TIME } from '../../contracts/api';
import type { Fase } from '../../domain/fases';
import type { HistoricoCalc, Status } from '../../domain/tipos';
import type { Prisma } from '../../generated/prisma/client';
import { db } from '../db';

export interface Ctx {
  userId: string;
  role: 'VENDEDOR' | 'GESTOR';
}

/**
 * Filtro das oportunidades visíveis (não excluídas). Para quem não é gestor, `ownerId` é ignorado
 * e vale o próprio usuário; para o gestor, ausente ou "time" significa todos.
 */
export function escopoOportunidades(ctx: Ctx, ownerId?: string): Prisma.OportunidadeWhereInput {
  // Sem esta guarda, um `userId` indefinido seria ignorado pelo Prisma e o vendedor veria tudo.
  if (!ctx.userId) throw new Error('Contexto sem usuário.');
  const dono = ctx.role === 'GESTOR' ? (ownerId === OWNER_TIME ? undefined : ownerId) : ctx.userId;
  return { deletedAt: null, ...(dono !== undefined && { ownerId: dono }) };
}

export async function nomesDeUsuarios(ids: string[]): Promise<Map<string, string>> {
  const usuarios = await db.user.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true, nome: true },
  });
  return new Map(usuarios.map((u) => [u.id, u.nome]));
}

export interface NovoHistorico {
  oportunidadeId: string;
  userId: string;
  em: Date;
  deFase?: Fase | null;
  paraFase?: Fase | null;
  deStatus?: Status | null;
  paraStatus?: Status | null;
  pulouFases?: boolean;
}

/** Só grava dentro da transação que muda a oportunidade. */
export async function registrarHistorico(tx: Prisma.TransactionClient, linha: NovoHistorico): Promise<void> {
  await tx.historicoFase.create({ data: linha });
}

export interface HistoricoRegistro {
  id: string;
  oportunidadeId: string;
  deFase: Fase | null;
  paraFase: Fase | null;
  deStatus: Status | null;
  paraStatus: Status | null;
  pulouFases: boolean;
  userId: string;
  userNome: string;
  em: Date;
}

/** Do mais recente para o mais antigo; `null` se a oportunidade não existe no escopo. */
export async function listarHistorico(ctx: Ctx, oportunidadeId: string): Promise<HistoricoRegistro[] | null> {
  const oportunidade = await db.oportunidade.findFirst({
    where: { id: oportunidadeId, ...escopoOportunidades(ctx) },
    select: { historico: { orderBy: [{ em: 'desc' }, { id: 'desc' }] } },
  });
  if (!oportunidade) return null;
  const nomes = await nomesDeUsuarios(oportunidade.historico.map((h) => h.userId));
  return oportunidade.historico.map((h) => ({ ...h, userNome: nomes.get(h.userId) ?? '' }));
}

/**
 * Histórico completo das oportunidades do escopo, para `taxasHistoricas` (RN-18).
 * Sem recorte de datas: a janela de 180 dias é regra do domínio.
 */
export async function listarHistoricoParaTaxas(
  ctx: Ctx,
  filtros: { ownerId?: string } = {},
): Promise<HistoricoCalc[]> {
  return db.historicoFase.findMany({
    where: { oportunidade: escopoOportunidades(ctx, filtros.ownerId) },
    select: {
      oportunidadeId: true,
      deFase: true,
      paraFase: true,
      deStatus: true,
      paraStatus: true,
      em: true,
    },
    orderBy: [{ em: 'asc' }, { id: 'asc' }],
  });
}
