/** T3.3: atividades, histórico e ações de hoje pela API, contra o db_test e com o relógio fixo. */
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acoesHojeRespostaSchema,
  atividadeSchema,
  atividadesRespostaSchema,
  erroSchema,
  historicoRespostaSchema,
} from '@/contracts/api';
import { GET as acoesHoje } from '@/app/api/acoes-hoje/route';
import { GET as getAtividades, POST as postAtividade } from '@/app/api/oportunidades/[id]/atividades/route';
import { GET as getHistorico } from '@/app/api/oportunidades/[id]/historico/route';
import { db } from '@/server/db';
import { fixarRelogio } from '@/server/services/relogio';
import { obterOportunidade } from '@/server/services/oportunidades';
import { semear } from '../../prisma/seed';
import { zerarBanco } from './setup';

const sessao = vi.hoisted(() => ({ id: null as string | null }));
vi.mock('@/server/auth/nextauth', () => ({
  auth: async () => (sessao.id ? { user: { id: sessao.id } } : null),
  signIn: vi.fn(),
  signOut: vi.fn(),
  handlers: {},
}));

const ANA = 'seed-user-ana';
const BRUNO = 'seed-user-bruno';
const GESTOR = 'seed-user-gestor';
const AGORA = new Date('2027-03-10T15:00:00-03:00');
const id = (chave: string) => `seed-oportunidade-${chave}`;
const URL_BASE = 'http://localhost/api';

const contexto = (chave: string) => ({ params: Promise.resolve({ id: id(chave) }) });

function listar(rota: typeof getAtividades, chave: string) {
  return rota(new Request(`${URL_BASE}/oportunidades/${id(chave)}`), contexto(chave));
}

function registrar(chave: string, corpo: unknown) {
  const request = new Request(`${URL_BASE}/oportunidades/${id(chave)}/atividades`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
  });
  return postAtividade(request, contexto(chave));
}

async function acoes(query = '') {
  const resposta = await acoesHoje(new Request(`${URL_BASE}/acoes-hoje${query}`));
  expect(resposta.status).toBe(200);
  return acoesHojeRespostaSchema.parse(await resposta.json()).itens;
}

async function esperarErro(resposta: Response, status: number, codigo: string) {
  expect(resposta.status).toBe(status);
  expect(erroSchema.parse(await resposta.json()).error.code).toBe(codigo);
}

const ligacao = { tipo: 'LIGACAO', descricao: 'Falei com o decisor', em: '2027-03-10T14:00:00-03:00' };

beforeEach(async () => {
  await zerarBanco();
  await semear(db, AGORA);
  fixarRelogio(AGORA);
  sessao.id = ANA;
});
afterEach(() => fixarRelogio(null));
afterAll(async () => {
  await db.$disconnect();
});

describe('atividades', () => {
  it('AC-3.3-a: POST com proximaAcaoEm atualiza a oportunidade', async () => {
    const resposta = await registrar('delta', {
      ...ligacao,
      proximaAcao: 'Enviar proposta revisada',
      proximaAcaoEm: '2027-03-12T10:00:00-03:00',
    });
    expect(resposta.status).toBe(201);
    const criada = atividadeSchema.parse(await resposta.json());
    expect(criada).toMatchObject({ oportunidadeId: id('delta'), userId: ANA, userNome: 'Ana' });

    // O GET da oportunidade é da T3.1; aqui a leitura é pelo serviço que ele usa.
    const depois = await obterOportunidade({ id: ANA, role: 'VENDEDOR' }, id('delta'));
    expect(depois.proximaAcao).toBe('Enviar proposta revisada');
    expect(depois.proximaAcaoEm).toBe('2027-03-12T13:00:00.000Z');
    expect(depois.ultimaInteracaoEm).toBe(AGORA.toISOString());
    expect(depois.alertas.map((a) => a.codigo)).not.toContain('SEM_PROXIMO_PASSO');

    const lista = atividadesRespostaSchema.parse(await (await listar(getAtividades, 'delta')).json());
    expect(lista.itens.map((a) => a.id)).toEqual([criada.id]);
  });

  it('corpo inválido ou campo desconhecido → 400', async () => {
    await esperarErro(await registrar('delta', '{'), 400, 'VALIDACAO');
    await esperarErro(await registrar('delta', { ...ligacao, tipo: 'FAX' }), 400, 'VALIDACAO');
    await esperarErro(await registrar('delta', { ...ligacao, userId: BRUNO }), 400, 'VALIDACAO');
    expect(await db.atividade.count()).toBe(0);
  });

  it('RN-33: oportunidade de outro dono ou inexistente → 404, sem gravar nada', async () => {
    sessao.id = BRUNO;
    await esperarErro(await registrar('delta', ligacao), 404, 'NAO_ENCONTRADO');
    await esperarErro(await listar(getAtividades, 'delta'), 404, 'NAO_ENCONTRADO');
    await esperarErro(await listar(getHistorico, 'delta'), 404, 'NAO_ENCONTRADO');
    await esperarErro(await listar(getHistorico, 'nao-existe'), 404, 'NAO_ENCONTRADO');
    expect(await db.atividade.count()).toBe(0);
  });
});

describe('histórico', () => {
  it('devolve o histórico da oportunidade; o gestor vê o de qualquer dono', async () => {
    for (const quem of [ANA, GESTOR]) {
      sessao.id = quem;
      const resposta = await listar(getHistorico, 'delta');
      expect(resposta.status).toBe(200);
      const { itens } = historicoRespostaSchema.parse(await resposta.json());
      expect(itens).toHaveLength(1);
      expect(itens[0]).toMatchObject({ paraFase: 'NEGOCIACAO', paraStatus: 'ABERTA', userNome: 'Ana' });
    }
  });
});

describe('ações de hoje', () => {
  const agendar = (chave: string, quando: string) =>
    db.oportunidade.update({ where: { id: id(chave) }, data: { proximaAcaoEm: new Date(quando) } });

  it('AC-3.3-b: vencendo hoje e sem próximo passo, sem duplicar', async () => {
    await agendar('alpha', '2027-03-10T23:59:00-03:00'); // hoje, mais tarde
    await agendar('beta', '2027-03-10T09:00:00-03:00'); // hoje, já vencida: entra pelos dois motivos
    await agendar('gama', '2027-03-11T00:00:00-03:00'); // amanhã: fica fora

    const itens = await acoes();
    // delta não tem próxima ação (RN-24) e vem primeiro.
    expect(itens.map((o) => o.id)).toEqual([id('delta'), id('beta'), id('alpha')]);
    expect(itens[1].alertas.map((a) => a.codigo)).toContain('SEM_PROXIMO_PASSO');
  });

  it('o gestor filtra por dono; o vendedor não vê o de outro', async () => {
    sessao.id = GESTOR;
    expect((await acoes()).map((o) => o.id).sort()).toEqual([id('cerrado'), id('delta')]);
    expect((await acoes('?ownerId=time')).length).toBe(2);
    expect((await acoes(`?ownerId=${BRUNO}`)).map((o) => o.id)).toEqual([id('cerrado')]);

    sessao.id = ANA;
    expect((await acoes(`?ownerId=${BRUNO}`)).map((o) => o.id)).toEqual([id('delta')]);
  });
});

it('sem sessão → 401 em todas as rotas', async () => {
  sessao.id = null;
  await esperarErro(await registrar('delta', ligacao), 401, 'NAO_AUTENTICADO');
  await esperarErro(await listar(getAtividades, 'delta'), 401, 'NAO_AUTENTICADO');
  await esperarErro(await listar(getHistorico, 'delta'), 401, 'NAO_AUTENTICADO');
  await esperarErro(await acoesHoje(new Request(`${URL_BASE}/acoes-hoje`)), 401, 'NAO_AUTENTICADO');
});
