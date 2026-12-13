import 'server-only';
import { db } from '../db';
import type { UsuarioAuth } from './tipos';

const campos = { id: true, nome: true, email: true, senhaHash: true, role: true, ativo: true } as const;

export function buscarUsuarioPorEmail(email: string): Promise<UsuarioAuth | null> {
  return db.user.findUnique({ where: { email }, select: campos });
}

export function buscarUsuarioPorId(id: string): Promise<UsuarioAuth | null> {
  return db.user.findUnique({ where: { id }, select: campos });
}
