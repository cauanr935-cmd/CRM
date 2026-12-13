/** Usuários: só o gestor (RN-32); para o vendedor, 404. */
import 'server-only';
import type { UsuariosResposta } from '../../contracts/api';
import * as repo from '../repositories/usuarios';
import type { Ator } from './escopo';

export async function listarUsuarios(ator: Ator): Promise<UsuariosResposta> {
  return { itens: await repo.listarUsuarios(ator) };
}
