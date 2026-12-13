/** T3.1: handlers de /api/oportunidades com Request real, sessão simulada e relógio fixo. */
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { erroSchema, oportunidadeSchema, oportunidadesRespostaSchema, type CodigoErro } from '@/contracts/api';
import * as colecao from '@/app/api/oportunidades/route';
import * as item from '@/app/api/oportunidades/[id]/route';
import * as fase from '@/app/api/oportunidades/[id]/fase/route';
import * as ganhar from '@/app/api/oportunidades/[id]/ganhar/route';
import * as perder from '@/app/api/oportunidades/[id]/perder/route';
import * as reabrir from '@/app/api/oportunidades/[id]/reabrir/route';
import { db } from '@/server/db';
import { fixarRelogio } from '@/server/services/relogio';
import { semear } from '../../prisma/seed';
import { zerarBanco } from './setup';

const sessao = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock('@/server/auth/nextauth', () => ({
  auth: async () => (sessao.userId ? { user: { id: sessao.userId } } : null),
  signIn: vi.fn(),
  signOut: vi.fn(),
  handlers: {},
}));

const ANA = 'seed-user-ana';
const BRUNO = 'seed-user-bruno';
const GESTOR = 'seed-user-gestor';
const AGORA = new Date('2027-03-10T15:00:00-03:00');
const id = (chave: string) => `seed-oportunidade-${chave}`;

type Handler = (request: Request, contexto: { params: Promise<{ id: string }> }) => Promise<Response>;

/** `corpo` texto vai como está; `undefined` manda a requisição sem corpo. */
function requisicao(metodo: string, caminho: string, corpo?: unknown): Request {
  return new Request(`http://localhost/api/oportunidades${caminho}`, {
    method: metodo,
    ...(corpo !== undefined && {
      headers: { 'content-type': 'application/json' },
      body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
    }),
  });
}

const chamar = (handler: Handler, metodo: string, alvo: string, corpo?: unknown) =>
  handler(requisicao(metodo, `/${alvo}`, corpo), { params: Promise.resolve({ id: alvo }) });

const listar = (query = '') => colecao.GET(requisicao('GET', query));
const criar = (corpo: unknown) => colecao.POST(requisicao('POST', '', corpo));

async function esperarErro(resposta: Response, status: number, code: CodigoErro) {
  expect(resposta.status).toBe(status);
  expect(erroSchema.parse(await resposta.json()).error.code).toBe(code);
}

async function esperarOportunidade(resposta: Response, status = 200) {
  expect(resposta.status).toBe(status);
  return oportunidadeSchema.parse(await resposta.json());
}

const NOVA = {
  titulo: 'Nova venda',
  empresaId: 'seed-empresa-alpha',
  valorCentavos: 1000050,
  fase: 'PROPOSTA',
  mesExpectativa: '2027-04',
};

beforeEach(async () => {
  fixarRelogio(AGORA);
  sessao.userId = ANA;
  await zerarBanco();
  await semear(db, AGORA);
});
afterEach(() => fixarRelogio(null));
afterAll(async () => {
  await db.$disconnect();
});

describe('criar, listar, editar e excluir', () => {
  it('AC-3.1-a: POST válido → 201 com probabilidade e ponderado', async () => {
    const criada = await esperarOportunidade(await criar(NOVA), 201);
    expect(criada).toMatchObject({ probabilidade: 25, ponderadoCentavos: 250013, ownerId: ANA, status: 'ABERTA' });
  });

  it('AC-3.1-a: valor fracionário, JSON inválido e corpo vazio → 400', async () => {
    await esperarErro(await criar({ ...NOVA, valorCentavos: 10.5 }), 400, 'VALIDACAO');
    await esperarErro(await criar('{'), 400, 'VALIDACAO');
    await esperarErro(await criar(undefined), 400, 'VALIDACAO');
  });

  it('AC-3.1-b: PATCH com fase, status ou probabilidade → 400 e nada muda (RN-02)', async () => {
    for (const corpo of [{ fase: 'FECHAMENTO' }, { status: 'GANHA' }, { probabilidade: 90 }]) {
      await esperarErro(await chamar(item.PATCH, 'PATCH', id('alpha'), corpo), 400, 'VALIDACAO');
    }
    const atual = await esperarOportunidade(await chamar(item.GET, 'GET', id('alpha')));
    expect(atual).toMatchObject({ fase: 'PROSPECCAO', status: 'ABERTA' });
  });

  it('PATCH edita os dados e o GET reflete', async () => {
    const editada = await esperarOportunidade(
      await chamar(item.PATCH, 'PATCH', id('beta'), { valorCentavos: 9000000 }),
    );
    expect(editada).toMatchObject({ valorCentavos: 9000000, ponderadoCentavos: 900000 });
    expect(await esperarOportunidade(await chamar(item.GET, 'GET', id('beta')))).toEqual(editada);
  });

  it('DELETE → 204 e depois 404', async () => {
    expect((await chamar(item.DELETE, 'DELETE', id('alpha'))).status).toBe(204);
    await esperarErro(await chamar(item.GET, 'GET', id('alpha')), 404, 'NAO_ENCONTRADO');
  });

  it('AC-3.1-e: GET ?status=ABERTA&fase=NEGOCIACAO devolve Gama e Delta', async () => {
    const resposta = await listar('?status=ABERTA&fase=NEGOCIACAO&ownerId=');
    expect(resposta.status).toBe(200);
    const { itens } = oportunidadesRespostaSchema.parse(await resposta.json());
    expect(itens.map((o) => o.id).sort()).toEqual([id('delta'), id('gama')]);
  });

  it('query inválida → 400', async () => {
    await esperarErro(await listar('?fase=OUTRA'), 400, 'VALIDACAO');
  });
});

describe('AC-3.1-c: fase, ganhar, perder e reabrir', () => {
  const mover = (chave: string, corpo: unknown) => chamar(fase.POST, 'POST', id(chave), corpo);
  const ganharDe = (chave: string, corpo?: unknown) => chamar(ganhar.POST, 'POST', id(chave), corpo);
  const perderDe = (chave: string, corpo: unknown) => chamar(perder.POST, 'POST', id(chave), corpo);
  const reabrirDe = (chave: string, corpo?: unknown) => chamar(reabrir.POST, 'POST', id(chave), corpo);

  it('RN-28: avançar uma fase ou voltar não pede confirmação', async () => {
    expect((await esperarOportunidade(await mover('alpha', { fase: 'REUNIAO' }))).probabilidade).toBe(10);
    expect((await esperarOportunidade(await mover('prime', { fase: 'PROSPECCAO' }))).fase).toBe('PROSPECCAO');
  });

  it('RN-28: pular sem confirmar → 409; confirmando → 200', async () => {
    await esperarErro(await mover('alpha', { fase: 'PROPOSTA' }), 409, 'PULO_NAO_CONFIRMADO');
    const movida = await esperarOportunidade(await mover('alpha', { fase: 'PROPOSTA', confirmarPulo: true }));
    expect(movida.fase).toBe('PROPOSTA');
  });

  it('fase inválida → 400', async () => {
    await esperarErro(await mover('alpha', { fase: 'OUTRA' }), 400, 'VALIDACAO');
  });

  it('RN-04: ganhar sem corpo usa o valor atual e agora', async () => {
    const ganha = await esperarOportunidade(await ganharDe('prime'));
    expect(ganha).toMatchObject({
      status: 'GANHA',
      valorFechadoCentavos: 10000000,
      fechadaEm: AGORA.toISOString(),
    });
  });

  it('RN-04: ganhar aceita valor e data informados', async () => {
    const corpo = { valorFechadoCentavos: 9500000, fechadaEm: '2027-03-01T10:00:00-03:00' };
    const ganha = await esperarOportunidade(await ganharDe('prime', corpo));
    expect(ganha).toMatchObject({ valorFechadoCentavos: 9500000, fechadaEm: '2027-03-01T13:00:00.000Z' });
  });

  it('RN-04: valor fracionário ou JSON inválido → 400; ganhar duas vezes → 409', async () => {
    await esperarErro(await ganharDe('prime', { valorFechadoCentavos: 1.5 }), 400, 'VALIDACAO');
    await esperarErro(await ganharDe('prime', '{'), 400, 'VALIDACAO');
    await esperarOportunidade(await ganharDe('prime', {}));
    await esperarErro(await ganharDe('prime'), 409, 'OPORTUNIDADE_NAO_ABERTA');
    await esperarErro(await mover('prime', { fase: 'PROPOSTA' }), 409, 'OPORTUNIDADE_NAO_ABERTA');
  });

  it('RN-05: perder grava o motivo', async () => {
    const perdida = await esperarOportunidade(await perderDe('beta', { motivoPerda: 'PRECO' }));
    expect(perdida).toMatchObject({ status: 'PERDIDA', motivoPerda: 'PRECO' });
    await esperarErro(await perderDe('beta', { motivoPerda: 'PRECO' }), 409, 'OPORTUNIDADE_NAO_ABERTA');
  });

  it('RN-05: sem motivo ou OUTRO sem detalhe → 400; OUTRO com detalhe → 200', async () => {
    await esperarErro(await perderDe('beta', {}), 400, 'VALIDACAO');
    await esperarErro(await perderDe('beta', { motivoPerda: 'OUTRO', detalhePerda: ' ' }), 400, 'VALIDACAO');
    const perdida = await esperarOportunidade(
      await perderDe('beta', { motivoPerda: 'OUTRO', detalhePerda: 'Mudou de sede' }),
    );
    expect(perdida.detalhePerda).toBe('Mudou de sede');
  });

  it('RN-06: reabrir sem corpo mantém a fase e limpa o fechamento', async () => {
    await esperarOportunidade(await ganharDe('gama'));
    const reaberta = await esperarOportunidade(await reabrirDe('gama'));
    expect(reaberta).toMatchObject({
      status: 'ABERTA',
      fase: 'NEGOCIACAO',
      valorFechadoCentavos: null,
      fechadaEm: null,
    });
  });

  it('RN-06: reabrir perdida limpa a perda; reabrir aberta → 409', async () => {
    await esperarOportunidade(await perderDe('beta', { motivoPerda: 'TIMING' }));
    const reaberta = await esperarOportunidade(await reabrirDe('beta', {}));
    expect(reaberta).toMatchObject({ status: 'ABERTA', motivoPerda: null, detalhePerda: null });
    await esperarErro(await reabrirDe('beta'), 409, 'OPORTUNIDADE_JA_ABERTA');
  });
});

describe('permissões', () => {
  const rotas: [string, Handler, string, unknown?][] = [
    ['GET', item.GET, 'GET'],
    ['PATCH', item.PATCH, 'PATCH', { titulo: 'Invasão' }],
    ['DELETE', item.DELETE, 'DELETE'],
    ['fase', fase.POST, 'POST', { fase: 'REUNIAO' }],
    ['ganhar', ganhar.POST, 'POST'],
    ['perder', perder.POST, 'POST', { motivoPerda: 'PRECO' }],
    ['reabrir', reabrir.POST, 'POST'],
  ];

  it.each(rotas)('AC-3.1-d: Bruno em oportunidade da Ana → 404 (%s)', async (_nome, handler, metodo, corpo) => {
    sessao.userId = BRUNO;
    await esperarErro(await chamar(handler, metodo, id('alpha'), corpo), 404, 'NAO_ENCONTRADO');
    sessao.userId = ANA;
    const intacta = await esperarOportunidade(await chamar(item.GET, 'GET', id('alpha')));
    expect(intacta).toMatchObject({ titulo: 'Implantação inicial', fase: 'PROSPECCAO', status: 'ABERTA' });
  });

  it.each(rotas)('sem sessão → 401 (%s)', async (_nome, handler, metodo, corpo) => {
    sessao.userId = null;
    await esperarErro(await chamar(handler, metodo, id('alpha'), corpo), 401, 'NAO_AUTENTICADO');
  });

  it('sem sessão → 401 na coleção', async () => {
    sessao.userId = null;
    await esperarErro(await listar(), 401, 'NAO_AUTENTICADO');
    await esperarErro(await criar(NOVA), 401, 'NAO_AUTENTICADO');
  });

  it('RN-31/32: vendedor não filtra por outro dono; gestor vê o time', async () => {
    sessao.userId = BRUNO;
    const doBruno = oportunidadesRespostaSchema.parse(await (await listar(`?ownerId=${ANA}`)).json());
    expect(new Set(doBruno.itens.map((o) => o.ownerId))).toEqual(new Set([BRUNO]));
    sessao.userId = GESTOR;
    const time = oportunidadesRespostaSchema.parse(await (await listar()).json());
    expect(time.itens).toHaveLength(10);
  });
});
