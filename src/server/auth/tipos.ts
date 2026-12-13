import type { UsuarioDTO } from '../../contracts/api';

export type Role = UsuarioDTO['role'];

export interface UsuarioSessao {
  id: string;
  nome: string;
  email: string;
  role: Role;
}

/** O que a autenticação precisa saber de um usuário gravado. */
export interface UsuarioAuth extends UsuarioSessao {
  senhaHash: string;
  ativo: boolean;
}
