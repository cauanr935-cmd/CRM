/** Usuários para as telas e serviços. Nunca seleciona `senhaHash`; login fica em `server/auth`. */
import 'server-only';
import type { UsuarioDTO } from '../../contracts/api';
import { db } from '../db';
import { ErroRepositorio, type Ator } from './empresas';

const campos = { id: true, nome: true, email: true, role: true, ativo: true } as const;

/** Todos os usuários, inclusive inativos. Só o gestor; para o vendedor, 404 (RN-33). */
export async function listarUsuarios(ator: Ator): Promise<UsuarioDTO[]> {
  if (ator.role !== 'GESTOR') throw new ErroRepositorio('NAO_ENCONTRADO');
  return db.user.findMany({ select: campos, orderBy: [{ nome: 'asc' }, { id: 'asc' }] });
}

/** Uso interno (ex.: validar o novo dono de uma oportunidade). Não verifica permissão. */
export async function buscarUsuario(id: string): Promise<UsuarioDTO | null> {
  return db.user.findUnique({ where: { id }, select: campos });
}
