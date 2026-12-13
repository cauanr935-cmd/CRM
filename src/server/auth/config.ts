/** Parte da configuração do Auth.js sem providers nem banco: é a que o `proxy` usa. */
import type { NextAuthConfig } from 'next-auth';
import type { DefaultSession } from 'next-auth';
import type { Role } from './tipos';

declare module 'next-auth' {
  interface User {
    role?: Role;
  }
  interface Session {
    user: { id: string; role: Role } & DefaultSession['user'];
  }
}

export const DURACAO_SESSAO_SEGUNDOS = 12 * 60 * 60;

export const configBase = {
  providers: [],
  pages: { signIn: '/login' },
  session: { strategy: 'jwt', maxAge: DURACAO_SESSAO_SEGUNDOS },
  callbacks: {
    jwt({ token, user }) {
      // `user` só vem no login.
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as Role;
      return session;
    },
  },
} satisfies NextAuthConfig;
