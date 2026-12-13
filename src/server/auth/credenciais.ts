/** Verificação de e-mail e senha. Lógica pura: a busca do usuário é injetada. */
import { compare, hash } from 'bcryptjs';
import { z } from 'zod';
import type { Role, UsuarioAuth } from './tipos';

export const CUSTO_BCRYPT = 10;

export const gerarHashSenha = (senha: string) => hash(senha, CUSTO_BCRYPT);

const credenciaisSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(320),
  password: z.string().min(1).max(200),
});

// Comparado quando o e-mail não existe, para o tempo de resposta não revelar quem tem conta.
let hashDescarte: Promise<string> | undefined;

export interface UsuarioAutorizado {
  id: string;
  name: string;
  email: string;
  role: Role;
}

/** `null` para entrada inválida, e-mail desconhecido, senha errada ou usuário inativo. */
export async function autorizarCredenciais(
  credenciais: unknown,
  buscarPorEmail: (email: string) => Promise<UsuarioAuth | null>,
): Promise<UsuarioAutorizado | null> {
  const entrada = credenciaisSchema.safeParse(credenciais);
  if (!entrada.success) return null;

  const usuario = await buscarPorEmail(entrada.data.email);
  const senhaConfere = await compare(
    entrada.data.password,
    usuario?.senhaHash ?? (await (hashDescarte ??= gerarHashSenha('descarte'))),
  );
  if (!usuario || !senhaConfere || !usuario.ativo) return null;

  return { id: usuario.id, name: usuario.nome, email: usuario.email, role: usuario.role };
}
