import 'server-only';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { configBase } from './config';
import { autorizarComLimite } from './limite';
import { buscarUsuarioPorEmail } from './usuarios';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...configBase,
  providers: [
    Credentials({
      credentials: {
        email: { label: 'E-mail', type: 'email' },
        password: { label: 'Senha', type: 'password' },
      },
      authorize: (credenciais, request) => autorizarComLimite(credenciais, request.headers, buscarUsuarioPorEmail),
    }),
  ],
});
