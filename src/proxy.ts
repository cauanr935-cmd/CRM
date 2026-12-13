/**
 * Checagem otimista (só o JWT, sem banco). A autorização de verdade é `requireUser()` em cada rota.
 * Também põe os cabeçalhos de segurança e recusa escritas em /api vindas de outro host.
 */
import NextAuth from 'next-auth';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { decidirAcesso } from './server/auth/acesso';
import { configBase } from './server/auth/config';
import { ErroAuth, respostaDeErroAuth, respostaErro } from './server/auth/erros';
import { comCabecalhos, novoNonce, origemRecusada, politicaCsp } from './server/auth/protecao';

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
  return seguir(request);
});

/** Segue para o app; a CSP posta na requisição (por `proxy`) é de onde o Next tira o nonce. */
function seguir(request: NextRequest) {
  return NextResponse.next({ request: { headers: request.headers } });
}

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const csp = politicaCsp(novoNonce());
  return comCabecalhos(await responder(request, event, csp), csp);
}

async function responder(request: NextRequest, event: NextFetchEvent, csp: string): Promise<Response> {
  if (origemRecusada(request.method, request.nextUrl, request.headers)) {
    return respostaErro('VALIDACAO', 'Origem da requisição não permitida.');
  }
  request.headers.set('content-security-policy', csp);
  // As rotas públicas nem leem a sessão.
  if (decidirAcesso(request.nextUrl.pathname, false) === 'liberar') return seguir(request);
  return (comSessao as unknown as (r: NextRequest, e: NextFetchEvent) => Promise<Response>)(request, event);
}

export const config = {
  matcher: [
    // Toda a API, mesmo caminhos com extensão (ex.: /api/export/pipeline.csv).
    '/api/:path*',
    '/((?!api/|_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
