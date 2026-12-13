/**
 * Autenticação (T2.4) sem banco: a busca de usuário é substituída; o Auth.js, o route handler
 * e o `proxy` são os de verdade.
 */
import { NextRequest, type NextFetchEvent } from 'next/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { erroSchema } from '@/contracts/api';
import type { UsuarioAuth } from '@/server/auth/tipos';

const usuarios = vi.hoisted(() => {
  // O next-auth importa `next/server` etc. sem extensão: o bundler do Next resolve, o Node puro (Vitest) não.
  // `process.getBuiltinModule` porque este bloco roda antes dos imports; o tipo é local (@types/node 20).
  type Resolver = (especificador: string, contexto: unknown, proximo?: Resolver) => unknown;
  const { registerHooks } = process.getBuiltinModule('node:module') as unknown as {
    registerHooks: (hooks: { resolve: Resolver }) => void;
  };
  registerHooks({
    resolve: (especificador, contexto, proximo) =>
      proximo!(especificador.replace(/^next\/(server|headers|navigation)$/, '$&.js'), contexto),
  });
  process.env.AUTH_SECRET = 'segredo-fixo-apenas-para-testes-000000000';
  process.env.AUTH_URL = 'http://localhost:3000';
  return new Map<string, unknown>();
});

vi.mock('@/server/auth/usuarios', () => {
  const todos = () => [...usuarios.values()] as UsuarioAuth[];
  return {
    buscarUsuarioPorEmail: async (email: string) => todos().find((u) => u.email === email) ?? null,
    buscarUsuarioPorId: async (id: string) => todos().find((u) => u.id === id) ?? null,
  };
});

import { POST } from '@/app/api/auth/[...nextauth]/route';
import { proxy, config } from '@/proxy';
import { decidirAcesso } from '@/server/auth/acesso';
import { autorizarCredenciais, gerarHashSenha } from '@/server/auth/credenciais';
import { comErrosDeAuth, ErroAuth } from '@/server/auth/erros';
import { criarGuardas } from '@/server/auth/guardas';
import { exigirAuthSecret } from '@/server/auth/segredo';
import { register } from '@/instrumentation';

const BASE = 'http://localhost:3000';
const SENHA = 'senha-correta';

beforeAll(async () => {
  const senhaHash = await gerarHashSenha(SENHA);
  const criar = (id: string, role: UsuarioAuth['role'], ativo = true) =>
    usuarios.set(id, { id, nome: id, email: `${id}@exemplo.com`, senhaHash, role, ativo });
  criar('ana', 'VENDEDOR');
  criar('gil', 'GESTOR');
  criar('ina', 'VENDEDOR', false);
});

const cookiesDe = (resposta: Response) =>
  resposta.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');

async function login(email: string, password: string) {
  const { GET } = await import('@/app/api/auth/[...nextauth]/route');
  const csrf = await GET(new NextRequest(`${BASE}/api/auth/csrf`));
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  return POST(
    new NextRequest(`${BASE}/api/auth/callback/credentials`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'x-auth-return-redirect': '1',
        cookie: cookiesDe(csrf),
      },
      body: new URLSearchParams({ csrfToken, email, password }).toString(),
    }),
  );
}

const evento = {} as NextFetchEvent;
const pedir = (caminho: string, cookie = '') =>
  proxy(new NextRequest(`${BASE}${caminho}`, { headers: { cookie } }), evento);

describe('AC-2.4-a: login', () => {
  it.each([
    ['senha errada', 'ana@exemplo.com', 'errada'],
    ['usuário inativo', 'ina@exemplo.com', SENHA],
    ['e-mail desconhecido', 'ninguem@exemplo.com', SENHA],
  ])('%s → 401 sem cookie de sessão', async (_, email, senha) => {
    const resposta = await login(email, senha);
    expect(resposta.status).toBe(401);
    const corpo = await resposta.json();
    expect(erroSchema.parse(corpo).error.code).toBe('NAO_AUTENTICADO');
    expect(new URL(corpo.url).searchParams.get('error')).toBe('CredentialsSignin');
    expect(cookiesDe(resposta)).not.toContain('session-token');
  });

  it('credenciais certas abrem uma sessão JWT com id e role', async () => {
    const resposta = await login('  GIL@exemplo.com ', SENHA);
    expect(resposta.status).toBe(200);
    const cookie = cookiesDe(resposta);
    expect(cookie).toContain('session-token');

    const { GET } = await import('@/app/api/auth/[...nextauth]/route');
    const sessao = await GET(new NextRequest(`${BASE}/api/auth/session`, { headers: { cookie } }));
    expect((await sessao.json()).user).toMatchObject({ id: 'gil', role: 'GESTOR' });
  });

  it('entrada incompleta não consulta o banco', async () => {
    const buscar = vi.fn();
    expect(await autorizarCredenciais({ email: 'ana@exemplo.com' }, buscar)).toBeNull();
    expect(buscar).not.toHaveBeenCalled();
  });

  it('usa bcrypt com custo >= 10', async () => {
    expect(Number((await gerarHashSenha('x')).split('$')[2])).toBeGreaterThanOrEqual(10);
  });
});

describe('AC-2.4-b: proxy', () => {
  it('GET /api/oportunidades sem sessão → 401 no formato da SPEC 6.4', async () => {
    const resposta = await pedir('/api/oportunidades');
    expect(resposta.status).toBe(401);
    expect(erroSchema.parse(await resposta.json()).error.code).toBe('NAO_AUTENTICADO');
  });

  it('cookie forjado → 401', async () => {
    expect((await pedir('/api/oportunidades', 'authjs.session-token=forjado')).status).toBe(401);
  });

  it('com sessão a requisição segue', async () => {
    const cookie = cookiesDe(await login('ana@exemplo.com', SENHA));
    const resposta = await pedir('/api/oportunidades', cookie);
    expect(resposta.status).toBe(200);
    expect(resposta.headers.get('x-middleware-next')).toBe('1');
  });

  it('página sem sessão redireciona para /login', async () => {
    const resposta = await pedir('/pipeline?fase=PROPOSTA');
    expect(resposta.status).toBe(307);
    const destino = new URL(resposta.headers.get('location')!);
    expect(destino.pathname).toBe('/login');
    expect(destino.searchParams.get('callbackUrl')).toBe('/pipeline?fase=PROPOSTA');
  });

  it.each(['/api/auth/session', '/api/health', '/login'])('%s é público', async (caminho) => {
    expect((await pedir(caminho)).headers.get('x-middleware-next')).toBe('1');
  });

  it('prefixo parecido não é público', () => {
    expect(decidirAcesso('/api/authx', false)).toBe('nao_autenticado');
    expect(decidirAcesso('/api/healthz', false)).toBe('nao_autenticado');
    expect(decidirAcesso('/loginx', false)).toBe('ir_para_login');
    expect(decidirAcesso('/', false)).toBe('ir_para_login');
  });

  it('o matcher inclui a API mesmo com extensão', () => {
    expect(config.matcher).toContain('/api/:path*');
  });
});

describe('AC-2.4-c: requireUser e requireGestor', () => {
  const guardas = (id?: string) =>
    criarGuardas({
      obterSessao: async () => (id ? { user: { id } } : null),
      buscarPorId: async (procurado) => (usuarios.get(procurado) as UsuarioAuth | undefined) ?? null,
    });

  it('requireGestor com vendedor → 404 (RN-33)', async () => {
    const rota = comErrosDeAuth(async () => Response.json(await guardas('ana').requireGestor()));
    const resposta = await rota();
    expect(resposta.status).toBe(404);
    expect(erroSchema.parse(await resposta.json()).error.code).toBe('NAO_ENCONTRADO');
  });

  it('requireGestor com gestor devolve o usuário sem o hash', async () => {
    expect(await guardas('gil').requireGestor()).toEqual({
      id: 'gil',
      nome: 'gil',
      email: 'gil@exemplo.com',
      role: 'GESTOR',
    });
  });

  it.each([undefined, 'ina', 'apagado'])('sessão %s → 401', async (id) => {
    await expect(guardas(id).requireUser()).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
    await expect(guardas(id).requireGestor()).rejects.toBeInstanceOf(ErroAuth);
  });

  it('comErrosDeAuth não engole outros erros', async () => {
    const rota = comErrosDeAuth(() => {
      throw new Error('outro');
    });
    await expect(rota()).rejects.toThrow('outro');
  });
});

describe('AC-2.4-d: AUTH_SECRET', () => {
  it.each([undefined, '', '   '])('valor %j falha com instrução clara', (valor) => {
    expect(() => exigirAuthSecret({ AUTH_SECRET: valor })).toThrow(/AUTH_SECRET.*openssl rand -base64 32/);
  });

  it('register() encerra o processo com a mensagem, mas não durante o build', async () => {
    const sair = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      vi.stubEnv('AUTH_SECRET', '');
      vi.stubEnv('NEXT_RUNTIME', 'nodejs');
      vi.stubEnv('NEXT_PHASE', 'phase-production-build');
      await register();
      expect(sair).not.toHaveBeenCalled();

      vi.stubEnv('NEXT_PHASE', '');
      await register();
      expect(sair).toHaveBeenCalledWith(1);
      expect(log).toHaveBeenCalledWith(expect.stringContaining('openssl rand -base64 32'));
    } finally {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    }
  });
});
