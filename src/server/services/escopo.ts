/** Quem pede e de quem são os dados pedidos (RN-31 a RN-33). */
import 'server-only';
import { OWNER_TIME } from '../../contracts/api';
import type { Ator } from '../repositories/empresas';
import type { Ctx } from '../repositories/historico';
import { buscarUsuario } from '../repositories/usuarios';
import { naoEncontrado } from './erros';

/** O usuário devolvido por `requireUser()` serve direto como `Ator`. */
export type { Ator };

export function ctxDe(ator: Ator): Ctx {
  return { userId: ator.id, role: ator.role };
}

/**
 * Vendedor: sempre ele mesmo (o `ownerId` pedido é ignorado). Gestor: o `ownerId` pedido, ou
 * `undefined` para o time inteiro; um usuário que não existe é 404.
 */
export async function donoDoEscopo(ator: Ator, ownerId?: string): Promise<string | undefined> {
  if (ator.role !== 'GESTOR') return ator.id;
  if (ownerId === undefined || ownerId === OWNER_TIME) return undefined;
  if (!(await buscarUsuario(ownerId))) throw naoEncontrado();
  return ownerId;
}
