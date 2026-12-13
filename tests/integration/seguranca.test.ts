/**
 * T5.3: revisão de segurança. Os casos saem de `ROTAS`: uma rota nova sem entrada em `CASOS`
 * quebra o typecheck (Record<ChaveRota, ...>) e o primeiro teste.
 */
import { join } from 'node:path';
import { NextRequest, type NextFetchEvent } from 'next/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { erroSchema, ROTAS, type ChaveRota, type DefRota } from '@/contracts/api';
import { autorizarComLimite, criarLimitador, JANELA_MS, limitadorDeLogin, MAX_FALHAS_POR_EMAIL, MAX_FALHAS_POR_IP } from '@/server/auth/limite';
import { gerarHashSenha } from '@/server/auth/credenciais';
import type { UsuarioAuth } from '@/server/auth/tipos';
import { db } from '@/server/db';
import { proxy } from '@/proxy';
import { semear } from '../../prisma/seed';
import { zerarBanco } from './setup';

const sessao = vi.hoisted(() => {
  // O next-auth importa `next/server` etc. sem extensão: o Node puro (Vitest) não resolve.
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
  return { userId: null as string | null };
});

// Só a sessão dos route handlers é trocada; `handlers` (o login) é o de verdade.
vi.mock('@/server/auth/nextauth', async (original) => ({
  ...(await original<typeof import('@/server/auth/nextauth')>()),
  auth: async () => (sessao.userId ? { user: { id: sessao.userId } } : null),
}));

const ANA = 'seed-user-ana';
const BRUNO = 'seed-user-bruno';
const GESTOR = 'seed-user-gestor';
const MES = '2027-03';
const BASE = 'http://localhost:3000';

// ---------------------------------------------------------------------------
// Chamada genérica de uma rota do contrato
// ---------------------------------------------------------------------------

interface Pedido {
  id?: string;
  query?: string;
  corpo?: unknown;
}

const caminhoDe = (rota: DefRota, p: Pedido) =>
  rota.rota.replace(':id', p.id ?? 'qualquer').replace(':mes', MES) + (p.query ?? '');

type Handler = (request: Request, contexto: { params: Promise<Record<string, string>> }) => Promise<Response>;

async function chamar(chave: ChaveRota, pedido: Pedido = {}): Promise<Response> {
  const rota: DefRota = ROTAS[chave];
  const pasta = rota.rota.replace(/:(\w+)/g, '[$1]');
  const modulo = (await import(/* @vite-ignore */ join(process.cwd(), 'src/app', pasta, 'route.ts'))) as Record<
    string,
    Handler
  >;
  let body: BodyInit | undefined;
  if (rota.corpo === 'multipart') {
    const form = new FormData();
    const csv = 'Empresa;Valor (R$);Fase;Expectativa Mês Fechamento;% Chance;Pipeline Balanceado\nNova;10;Reunião;03/2027;;\n';
    form.set('arquivo', new File([csv], 'p.csv', { type: 'text/csv' }));
    body = form;
  } else if (pedido.corpo !== undefined) {
    body = JSON.stringify(pedido.corpo);
  }
  const request = new Request(`http://t${caminhoDe(rota, pedido)}`, { method: rota.metodo, body });
  return modulo[rota.metodo](request, { params: Promise.resolve({ id: pedido.id ?? 'qualquer', mes: MES }) });
}

async function esperar404(resposta: Response): Promise<void> {
  expect(resposta.status).toBe(404);
  expect(erroSchema.parse(await resposta.json()).error.code).toBe('NAO_ENCONTRADO');
}

// ---------------------------------------------------------------------------
// Cenários "outro dono"
// ---------------------------------------------------------------------------

type Caso =
  /** O recurso é de Bruno: Ana recebe 404 e Bruno (controle) consegue com o mesmo pedido. */
  | { tipo: '404'; preparar: () => Promise<Pedido>; dono?: string }
  /** A rota não devolve 404: Ana pede dados de Bruno e não recebe nenhum. */
  | { tipo: 'isolado'; verificar: () => Promise<void> }
  | { tipo: 'nao_se_aplica'; motivo: string };

const daBruno = () =>
  db.oportunidade.findFirstOrThrow({ where: { ownerId: BRUNO, status: 'ABERTA', deletedAt: null } });

const oportunidadeAlheia = (corpo?: unknown): Caso => ({
  tipo: '404',
  preparar: async () => ({ id: (await daBruno()).id, corpo }),
});

async function empresaDeBruno() {
  return db.empresa.create({ data: { nome: 'Só do Bruno', criadoPorId: BRUNO } });
}

const contatoAlheio = (corpo?: unknown): Caso => ({
  tipo: '404',
  preparar: async () => {
    const { id: empresaId } = await empresaDeBruno();
    const contato = await db.contato.create({ data: { empresaId, nome: 'C', papel: 'DECISOR' } });
    return { id: contato.id, corpo };
  },
});

/** A resposta de Ana com `ownerId` de Bruno é a mesma que sem ele. */
const ignoraOwnerId = (chave: ChaveRota, corpo?: unknown, query = ''): Caso => ({
  tipo: 'isolado',
  verificar: async () => {
    const proprio = await chamar(chave, { query: query && `?${query}`, corpo });
    const alheio = await chamar(chave, { query: `?ownerId=${BRUNO}${query && `&${query}`}`, corpo });
    expect(alheio.status).toBe(200);
    const texto = await alheio.text();
    expect(texto).toBe(await proprio.text());
    expect(texto).not.toContain(BRUNO);
  },
});

const compartilhada = (motivo: string): Caso => ({ tipo: 'nao_se_aplica', motivo });

const CASOS: Record<ChaveRota, Caso> = {
  'GET /api/fases': compartilhada('tabela fixa, sem dono'),
  'GET /api/empresas': compartilhada('empresas são lidas por todos (RN-31)'),
  'POST /api/empresas': compartilhada('cria para o próprio usuário; `criadoPorId` no corpo é 400'),
  'GET /api/empresas/:id': {
    tipo: 'isolado',
    verificar: async () => {
      const { empresaId } = await daBruno();
      const resposta = await chamar('GET /api/empresas/:id', { id: empresaId });
      expect(resposta.status).toBe(200);
      const { oportunidades } = (await resposta.json()) as { oportunidades: { ownerId: string }[] };
      expect(oportunidades.filter((o) => o.ownerId !== ANA)).toEqual([]);
    },
  },
  'PATCH /api/empresas/:id': {
    tipo: '404',
    preparar: async () => ({ id: (await empresaDeBruno()).id, corpo: { nome: 'Outra' } }),
  },
  'DELETE /api/empresas/:id': { tipo: '404', preparar: async () => ({ id: (await empresaDeBruno()).id }) },
  'GET /api/empresas/:id/contatos': compartilhada('contatos são lidos por todos (RN-31)'),
  'POST /api/empresas/:id/contatos': {
    tipo: '404',
    preparar: async () => ({ id: (await empresaDeBruno()).id, corpo: { nome: 'X', papel: 'OUTRO' } }),
  },
  'PATCH /api/contatos/:id': contatoAlheio({ nome: 'Y' }),
  'DELETE /api/contatos/:id': contatoAlheio(),
  'GET /api/oportunidades': {
    tipo: 'isolado',
    verificar: async () => {
      const resposta = await chamar('GET /api/oportunidades', { query: `?ownerId=${BRUNO}` });
      const { itens } = (await resposta.json()) as { itens: { ownerId: string }[] };
      expect(itens.length).toBeGreaterThan(0);
      expect(itens.filter((o) => o.ownerId !== ANA)).toEqual([]);
    },
  },
  'POST /api/oportunidades': {
    tipo: 'isolado',
    verificar: async () => {
      const { empresaId } = await daBruno();
      const corpo = { titulo: 'T', empresaId, valorCentavos: 1, mesExpectativa: MES };
      expect((await chamar('POST /api/oportunidades', { corpo: { ...corpo, ownerId: BRUNO } })).status).toBe(400);
      const resposta = await chamar('POST /api/oportunidades', { corpo });
      expect(await resposta.json()).toMatchObject({ ownerId: ANA });
    },
  },
  'GET /api/oportunidades/:id': oportunidadeAlheia(),
  'PATCH /api/oportunidades/:id': oportunidadeAlheia({ titulo: 'Outro' }),
  'DELETE /api/oportunidades/:id': oportunidadeAlheia(),
  'POST /api/oportunidades/:id/fase': oportunidadeAlheia({ fase: 'FECHAMENTO', confirmarPulo: true }),
  'POST /api/oportunidades/:id/ganhar': oportunidadeAlheia({}),
  'POST /api/oportunidades/:id/perder': oportunidadeAlheia({ motivoPerda: 'PRECO' }),
  'POST /api/oportunidades/:id/reabrir': {
    tipo: '404',
    preparar: async () => {
      const { id } = await daBruno();
      await db.oportunidade.update({ where: { id }, data: { status: 'PERDIDA', motivoPerda: 'PRECO', fechadaEm: new Date() } });
      return { id };
    },
  },
  'GET /api/oportunidades/:id/historico': oportunidadeAlheia(),
  'GET /api/oportunidades/:id/atividades': oportunidadeAlheia(),
  'POST /api/oportunidades/:id/atividades': oportunidadeAlheia({
    tipo: 'NOTA',
    descricao: 'x',
    em: '2026-12-01T12:00:00.000Z',
  }),
  'GET /api/dashboard': ignoraOwnerId('GET /api/dashboard'),
  'GET /api/acoes-hoje': ignoraOwnerId('GET /api/acoes-hoje'),
  'GET /api/metas/:mes': ignoraOwnerId('GET /api/metas/:mes'),
  'PUT /api/metas/:mes': {
    tipo: '404',
    preparar: async () => ({ corpo: { userId: BRUNO, valorCentavos: 100 } }),
  },
  'POST /api/meta-reversa': ignoraOwnerId('POST /api/meta-reversa', {
    metaCentavos: 1_000_000,
    ticketMedioCentavos: 100_000,
    taxaPropostaVenda: 50,
    taxaReuniaoProposta: 50,
    taxaProspectReuniao: 50,
  }),
  'GET /api/export/pipeline.csv': {
    tipo: 'isolado',
    verificar: async () => {
      const csv = async (query: string) => (await chamar('GET /api/export/pipeline.csv', { query })).text();
      expect(await csv(`?ownerId=${BRUNO}`)).toBe(await csv(''));
    },
  },
  'POST /api/import/pipeline': {
    tipo: 'isolado',
    verificar: async () => {
      expect((await chamar('POST /api/import/pipeline')).status).toBe(200);
      const nova = await db.oportunidade.findFirstOrThrow({ where: { empresa: { nome: 'Nova' } } });
      expect(nova.ownerId).toBe(ANA);
    },
  },
  'GET /api/usuarios': { tipo: '404', preparar: async () => ({}), dono: GESTOR },
};

const chaves = Object.keys(ROTAS) as ChaveRota[];
const evento = {} as NextFetchEvent;

const pedir = (caminho: string, init: { method?: string; headers?: Record<string, string> } = {}) =>
  proxy(new NextRequest(`${BASE}${caminho}`, init), evento);

beforeAll(async () => {
  await zerarBanco();
  await semear(db);
});
beforeEach(() => {
  sessao.userId = ANA;
  limitadorDeLogin.limpar();
});
afterAll(async () => {
  await db.$disconnect();
});

describe('AC-5.3-a: toda rota de ROTAS', () => {
  it('tem um caso de "outro dono" (ou o motivo de não se aplicar)', () => {
    expect(Object.keys(CASOS).sort()).toEqual([...chaves].sort());
  });

  it.each(chaves)('%s sem sessão → 401 (handler e proxy)', async (chave) => {
    sessao.userId = null;
    const resposta = await chamar(chave);
    expect(resposta.status).toBe(401);
    expect(erroSchema.parse(await resposta.json()).error.code).toBe('NAO_AUTENTICADO');

    const noProxy = await pedir(caminhoDe(ROTAS[chave], {}), { method: ROTAS[chave].metodo });
    expect(noProxy.status).toBe(401);
  });

  const com404 = chaves.filter((c) => CASOS[c].tipo === '404');
  it.each(com404)('%s de outro dono → 404', async (chave) => {
    await zerarBanco();
    await semear(db);
    const caso = CASOS[chave] as Extract<Caso, { tipo: '404' }>;
    const pedido = await caso.preparar();
    await esperar404(await chamar(chave, pedido));
    // Controle: o pedido é válido, então o 404 veio do dono.
    sessao.userId = caso.dono ?? BRUNO;
    if (chave === 'PUT /api/metas/:mes') sessao.userId = GESTOR;
    expect((await chamar(chave, pedido)).status).toBe(ROTAS[chave].status);
  });

  const isoladas = chaves.filter((c) => CASOS[c].tipo === 'isolado');
  it.each(isoladas)('%s não entrega nem grava dados em nome de outro dono', async (chave) => {
    await zerarBanco();
    await semear(db);
    await (CASOS[chave] as Extract<Caso, { tipo: 'isolado' }>).verificar();
  });

  it('só dispensam o caso as rotas de dados compartilhados', () => {
    expect(chaves.filter((c) => CASOS[c].tipo === 'nao_se_aplica')).toEqual([
      'GET /api/fases',
      'GET /api/empresas',
      'POST /api/empresas',
      'GET /api/empresas/:id/contatos',
    ]);
  });
});

async function login(email: string, password: string, ip = '10.0.0.1'): Promise<number> {
  const { GET, POST } = await import('@/app/api/auth/[...nextauth]/route');
  const csrf = await GET(new NextRequest(`${BASE}/api/auth/csrf`));
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  const resposta = await POST(
    new NextRequest(`${BASE}/api/auth/callback/credentials`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'x-auth-return-redirect': '1',
        'x-forwarded-for': ip,
        cookie: csrf.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '),
      },
      body: new URLSearchParams({ csrfToken, email, password }).toString(),
    }),
  );
  return resposta.status;
}

describe('cabeçalhos de segurança (AC-5.3-c)', () => {
  it.each([
    ['página pública', '/login'],
    ['redirecionamento sem sessão', '/pipeline'],
    ['API sem sessão', '/api/oportunidades'],
    ['rota do Auth.js', '/api/auth/csrf'],
  ])('%s', async (_, caminho) => {
    const { headers } = await pedir(caminho);
    const csp = headers.get('content-security-policy')!;
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toMatch(/script-src 'self' 'nonce-[\w+/=-]+' 'strict-dynamic'(;|$)/);
    expect(headers.get('x-frame-options')).toBe('DENY');
    expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('o nonce muda a cada requisição e chega ao Next no cabeçalho da requisição', async () => {
    const um = await pedir('/login');
    const dois = await pedir('/login');
    const csp = um.headers.get('content-security-policy');
    expect(csp).not.toBe(dois.headers.get('content-security-policy'));
    expect(um.headers.get('x-middleware-request-content-security-policy')).toBe(csp);
  });
});

describe('Origin nas escritas em /api', () => {
  const escritas = chaves.filter((c) => ROTAS[c].metodo !== 'GET');
  const enviar = (chave: ChaveRota, origin: string) =>
    pedir(caminhoDe(ROTAS[chave], {}), { method: ROTAS[chave].metodo, headers: { origin, host: 'localhost:3000' } });

  it.each(escritas)('%s: outro host é recusado; o próprio passa', async (chave) => {
    const recusada = await enviar(chave, 'https://evil.example');
    expect(recusada.status).toBe(400);
    expect(erroSchema.parse(await recusada.json()).error.message).toBe('Origem da requisição não permitida.');
    // Passa da checagem e para na falta de sessão.
    expect((await enviar(chave, BASE)).status).toBe(401);
  });

  it.each(['null', 'http://localhost:3001', 'http://localhost:3000.evil.example'])('Origin %s é recusado', async (o) => {
    expect((await enviar('POST /api/empresas', o)).status).toBe(400);
  });

  it('vale também para o Auth.js; leitura não é afetada', async () => {
    const headers = { origin: 'https://evil.example' };
    expect((await pedir('/api/auth/callback/credentials', { method: 'POST', headers })).status).toBe(400);
    expect((await pedir('/api/oportunidades', { headers })).status).toBe(401);
  });

  it('atrás de proxy reverso compara com x-forwarded-host', async () => {
    const headers = { origin: 'https://crm.exemplo', host: 'app:3000', 'x-forwarded-host': 'crm.exemplo' };
    expect((await pedir('/api/empresas', { method: 'POST', headers })).status).toBe(401);
  });
});

describe('limite de tentativas de login', () => {
  const headers = (ip: string) => new Headers({ 'x-forwarded-for': ip });
  let usuario: UsuarioAuth;
  beforeAll(async () => {
    usuario = { id: 'u', nome: 'U', email: 'u@x.com', role: 'VENDEDOR', ativo: true, senhaHash: await gerarHashSenha('certa') };
  });
  const buscar = async (email: string) => (email === usuario.email ? usuario : null);

  it('bloqueia o e-mail depois de N falhas, mesmo com senha certa, e libera após a janela', async () => {
    let agora = 0;
    const limitador = criarLimitador(() => agora);
    const tentar = (password: string, ip = '1.1.1.1') =>
      autorizarComLimite({ email: ' U@X.com ', password }, headers(ip), buscar, limitador);

    for (let i = 0; i < MAX_FALHAS_POR_EMAIL; i++) expect(await tentar('errada')).toBeNull();
    expect(await tentar('certa')).toBeNull();
    expect(await tentar('certa', '2.2.2.2')).toBeNull();
    agora = JANELA_MS + 1;
    expect(await tentar('certa')).toMatchObject({ id: 'u' });
  });

  it('logins válidos não contam, e um acerto zera o e-mail', async () => {
    const limitador = criarLimitador();
    const tentar = (password: string) =>
      autorizarComLimite({ email: usuario.email, password }, headers('1.1.1.1'), buscar, limitador);
    for (let i = 0; i < MAX_FALHAS_POR_IP + 5; i++) expect(await tentar('certa')).not.toBeNull();
    for (let i = 0; i < MAX_FALHAS_POR_EMAIL - 1; i++) await tentar('errada');
    expect(await tentar('certa')).not.toBeNull();
    for (let i = 0; i < MAX_FALHAS_POR_EMAIL - 1; i++) await tentar('errada');
    expect(await tentar('certa')).not.toBeNull();
  });

  it('bloqueia o IP que erra em vários e-mails, sem afetar outro IP', async () => {
    const limitador = criarLimitador();
    const tentar = (email: string, ip: string) =>
      autorizarComLimite({ email, password: 'certa' }, headers(ip), buscar, limitador);
    for (let i = 0; i < MAX_FALHAS_POR_IP; i++) await tentar(`n${i}@x.com`, '9.9.9.9');
    expect(await tentar(usuario.email, '9.9.9.9')).toBeNull();
    expect(await tentar(usuario.email, '8.8.8.8')).not.toBeNull();
  });

  it('pedidos simultâneos não passam do limite', async () => {
    const limitador = criarLimitador();
    const consultas = vi.fn(buscar);
    await Promise.all(
      Array.from({ length: MAX_FALHAS_POR_EMAIL * 2 }, () =>
        autorizarComLimite({ email: usuario.email, password: 'errada' }, headers('1.1.1.1'), consultas, limitador),
      ),
    );
    expect(consultas).toHaveBeenCalledTimes(MAX_FALHAS_POR_EMAIL);
  });

  it('está ligado ao login de verdade (POST /api/auth/callback/credentials)', async () => {
    const senha = process.env.SEED_PASSWORD || 'demo1234';
    expect(await login('ana@demo.local', senha)).toBe(200);
    for (let i = 0; i < MAX_FALHAS_POR_EMAIL; i++) expect(await login('ana@demo.local', 'errada')).toBe(401);
    expect(await login('ana@demo.local', senha)).toBe(401);
    expect(await login('bruno@demo.local', senha)).toBe(200);
  });
});
