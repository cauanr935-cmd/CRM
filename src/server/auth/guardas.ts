/** `requireUser` / `requireGestor` sem dependências concretas, para testes. */
import { ErroAuth } from './erros';
import type { UsuarioAuth, UsuarioSessao } from './tipos';

export interface DependenciasGuardas {
  obterSessao: () => Promise<{ user?: { id?: string } } | null>;
  buscarPorId: (id: string) => Promise<UsuarioAuth | null>;
}

export function criarGuardas({ obterSessao, buscarPorId }: DependenciasGuardas) {
  /**
   * O banco é consultado a cada chamada: desativar um usuário ou mudar o papel vale na hora,
   * sem esperar o JWT expirar.
   */
  async function requireUser(): Promise<UsuarioSessao> {
    const id = (await obterSessao())?.user?.id;
    const usuario = id ? await buscarPorId(id) : null;
    if (!usuario?.ativo) throw new ErroAuth('NAO_AUTENTICADO');
    return { id: usuario.id, nome: usuario.nome, email: usuario.email, role: usuario.role };
  }

  /** Vendedor recebe 404, não 403 (RN-33). */
  async function requireGestor(): Promise<UsuarioSessao> {
    const usuario = await requireUser();
    if (usuario.role !== 'GESTOR') throw new ErroAuth('NAO_ENCONTRADO');
    return usuario;
  }

  return { requireUser, requireGestor };
}
