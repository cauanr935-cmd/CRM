'use server';

import { AuthError } from 'next-auth';
import { signIn } from '@/server/auth';

export interface EstadoLogin {
  erro: string | null;
  email: string;
}

/** Só caminhos do próprio site (evita redirecionamento aberto). */
function destinoSeguro(valor: FormDataEntryValue | null): string {
  const caminho = typeof valor === 'string' ? valor : '';
  const interno = caminho.startsWith('/') && new URL(caminho, 'http://local').origin === 'http://local';
  return interno && caminho !== '/' && !caminho.startsWith('/login') ? caminho : '/pipeline';
}

export async function entrar(_anterior: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('senha') ?? '');
  if (!email || !password) return { erro: 'Informe o e-mail e a senha.', email };
  try {
    await signIn('credentials', { email, password, redirectTo: destinoSeguro(form.get('callbackUrl')) });
  } catch (erro) {
    // O redirecionamento do Next também passa por aqui e precisa seguir adiante.
    if (!(erro instanceof AuthError)) throw erro;
    const recusado = erro.type === 'CredentialsSignin';
    return { erro: recusado ? 'E-mail ou senha inválidos.' : 'Não foi possível entrar. Tente novamente.', email };
  }
  return { erro: null, email };
}
