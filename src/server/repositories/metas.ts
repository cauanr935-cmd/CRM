/** Metas mensais (RN-31/32): o vendedor lê e define a própria; o gestor, a de qualquer usuário. */
import 'server-only';
import { OWNER_TIME, type MetaDefinir, type MetaDTO, type MetasResposta } from '../../contracts/api';
import { somarCentavos } from '../../domain/money';
import { db } from '../db';
import { ErroRepositorio, ouNaoEncontrado, type Ator } from './empresas';

/** BIGINT do banco para número; falha em vez de perder precisão (RN-07). */
export function bigintParaNumero(valor: bigint): number {
  const numero = Number(valor);
  if (!Number.isSafeInteger(numero)) throw new Error(`Valor fora do intervalo seguro: ${valor}`);
  return numero;
}

/** Centavos recebidos para BIGINT; só inteiros seguros e não negativos. */
export function centavosParaBigint(centavos: number): bigint {
  if (!Number.isSafeInteger(centavos) || centavos < 0) {
    throw new ErroRepositorio('VALIDACAO', 'O valor deve ser um número inteiro de centavos, sem sinal.');
  }
  return BigInt(centavos);
}

/** Para o vendedor, `ownerId` é ignorado. Para o gestor, sem `ownerId` ou "time" traz todas. */
export async function listarMetas(ator: Ator, mes: string, ownerId?: string): Promise<MetasResposta> {
  const doGestor = ownerId === OWNER_TIME ? undefined : ownerId;
  const userId = ator.role === 'GESTOR' ? doGestor : ator.id;
  const metas = await db.meta.findMany({
    where: { mes, userId },
    include: { user: { select: { nome: true } } },
    orderBy: [{ user: { nome: 'asc' } }, { userId: 'asc' }],
  });
  const itens = metas.map((m) => ({
    userId: m.userId,
    userNome: m.user.nome,
    mes: m.mes,
    valorCentavos: bigintParaNumero(m.valorCentavos),
  }));
  const totalCentavos = itens.length ? somarCentavos(itens.map((m) => m.valorCentavos)) : null;
  return { mes, itens, totalCentavos };
}

/** Cria ou altera a meta de (usuário, mês). Vendedor definindo a de outro recebe 404 (RN-33). */
export async function definirMeta(ator: Ator, mes: string, dados: MetaDefinir): Promise<MetaDTO> {
  const { userId } = dados;
  if (ator.role !== 'GESTOR' && userId !== ator.id) throw new ErroRepositorio('NAO_ENCONTRADO');
  const valorCentavos = centavosParaBigint(dados.valorCentavos);
  const usuario = await ouNaoEncontrado(
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { nome: true } }),
  );
  // Sem `include`: assim o Prisma usa o ON CONFLICT do banco e gravações simultâneas não colidem.
  const meta = await db.meta.upsert({
    where: { userId_mes: { userId, mes } },
    create: { userId, mes, valorCentavos },
    update: { valorCentavos },
  });
  return { userId, userNome: usuario.nome, mes, valorCentavos: bigintParaNumero(meta.valorCentavos) };
}
