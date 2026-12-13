/**
 * Checagem otimista (só o JWT, sem banco). A autorização de verdade é `requireUser()` em cada rota.
 */
import NextAuth from 'next-auth';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { decidirAcesso } from './server/auth/acesso';
import { configBase } from './server/auth/config';
import { ErroAuth, respostaDeErroAuth } from './server/auth/erros';

const { auth } = NextAuth(configBase);

const comSessao = auth((request) => {
  const { pathname, search } = request.nextUrl;
  const decisao = decidirAcesso(pathname, Boolean(request.auth?.user?.id));

  if (decisao === 'nao_autenticado') return respostaDeErroAuth(new ErroAuth('NAO_AUTENTICADO'))!;
  if (decisao === 'ir_para_login') {
    const login = new URL('/login', request.url);
    login.searchParams.set('callbackUrl', `${pathname}${search}`);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
});

export function proxy(request: NextRequest, event: NextFetchEvent) {
  // As rotas públicas nem leem a sessão.
  if (decidirAcesso(request.nextUrl.pathname, false) === 'liberar') return NextResponse.next();
  return (comSessao as unknown as (r: NextRequest, e: NextFetchEvent) => Promise<Response>)(request, event);
}

export const config = {
  matcher: [
    // Toda a API, mesmo caminhos com extensão (ex.: /api/export/pipeline.csv).
    '/api/:path*',
    '/((?!api/|_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
