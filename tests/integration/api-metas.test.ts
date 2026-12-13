/** T3.5: rotas de metas, meta reversa, fases e usuários, com Request real e sessão simulada. */
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  erroSchema,
  faseInfoSchema,
  metaReversaRespostaSchema,
  metaSchema,
  metasRespostaSchema,
  usuariosRespostaSchema,
} from '@/contracts/api';
import { FASES } from '@/domain/fases';
import { GET as getFases } from '@/app/api/fases/route';
import { POST as postMetaReversa } from '@/app/api/meta-reversa/route';
import { GET as getMetas, PUT as putMeta } from '@/app/api/metas/[mes]/route';
import { GET as getUsuarios } from '@/app/api/usuarios/route';
import { db } from '@/server/db';
import { fixarRelogio } from '@/server/services/relogio';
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
const MES = '2027-03';

const livro = JSON.parse(readFileSync('fixtures/livro-meta-reversa.json', 'utf8'));
const ENTRADA = livro.entrada;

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

const url = (caminho: string) => `http://teste${caminho}`;
const ctx = (mes: string) => ({ params: Promise.resolve({ mes }) });
const corpo = (metodo: string, caminho: string, dados: unknown) =>
  new Request(url(caminho), {
    method: metodo,
    headers: { 'content-type': 'application/json' },
    body: typeof dados === 'string' ? dados : JSON.stringify(dados),
  });

const metas = (query = '', mes = MES) => getMetas(new Request(url(`/api/metas/${mes}${query}`)), ctx(mes));
const definir = (dados: unknown, mes = MES) => putMeta(corpo('PUT', `/api/metas/${mes}`, dados), ctx(mes));
const simular = (dados: unknown, query = '') =>
  postMetaReversa(corpo('POST', `/api/meta-reversa${query}`, dados));

async function esperarErro(resposta: Response, status: number, code: string) {
  expect(resposta.status).toBe(status);
  expect(erroSchema.parse(await resposta.json()).error.code).toBe(code);
}

describe('sessão', () => {
  it('todas as rotas respondem 401 sem sessão', async () => {
    sessao.id = null;
    const respostas = await Promise.all([
      getFases(),
      getUsuarios(),
      metas(),
      definir({ userId: ANA, valorCentavos: 1 }),
      simular(ENTRADA),
    ]);
    for (const resposta of respostas) await esperarErro(resposta, 401, 'NAO_AUTENTICADO');
  });
});

describe('POST /api/meta-reversa', () => {
  it('AC-3.5-a: entrada do livro com o seed da Ana', async () => {
    const resposta = await simular(ENTRADA);
    expect(resposta.status).toBe(200);
    const dados = metaReversaRespostaSchema.parse(await resposta.json());
    expect(dados.necessario).toEqual({ vendas: 4, propostas: 16, reunioes: 32, prospects: 107 });
    expect(dados.atual).toMatchObject({ prospects: 6, reunioes: 5, propostas: 4 });
    expect(dados.lacuna).toEqual({
      prospects: 101,
      reunioes: 27,
      propostas: 12,
      fechamentos: 4 - dados.atual.ganhasNoMes,
    });
  });

  it('vendedor ignora ownerId; gestor filtra, e dono inexistente é 404', async () => {
    const daAna = await (await simular(ENTRADA, `?ownerId=${BRUNO}`)).json();
    expect(daAna.atual.prospects).toBe(6);

    sessao.id = GESTOR;
    const time = await (await simular(ENTRADA, '?ownerId=time')).json();
    const doBruno = await (await simular(ENTRADA, `?ownerId=${BRUNO}`)).json();
    expect(time.atual.prospects).toBe(daAna.atual.prospects + doBruno.atual.prospects);
    await esperarErro(await simular(ENTRADA, '?ownerId=ninguem'), 404, 'NAO_ENCONTRADO');
  });

  it('entrada inválida é 400', async () => {
    for (const dados of [
      { ...ENTRADA, ticketMedioCentavos: 0 },
      { ...ENTRADA, taxaPropostaVenda: 101 },
      { ...ENTRADA, metaCentavos: 10.5 },
      '{',
    ]) {
      await esperarErro(await simular(dados), 400, 'VALIDACAO');
    }
    await esperarErro(await simular(ENTRADA, '?mes=2027-13'), 400, 'VALIDACAO');
  });
});

describe('metas', () => {
  it('AC-3.5-b: vendedor definindo meta de outro recebe 404 e nada muda; gestor recebe 200', async () => {
    sessao.id = GESTOR;
    const antes = metasRespostaSchema.parse(await (await metas(`?ownerId=${BRUNO}`)).json());

    sessao.id = ANA;
    await esperarErro(await definir({ userId: BRUNO, valorCentavos: 123 }), 404, 'NAO_ENCONTRADO');

    sessao.id = GESTOR;
    expect(await (await metas(`?ownerId=${BRUNO}`)).json()).toEqual(antes);
    const resposta = await definir({ userId: BRUNO, valorCentavos: 123 });
    expect(resposta.status).toBe(200);
    expect(metaSchema.parse(await resposta.json())).toMatchObject({
      userId: BRUNO,
      mes: MES,
      valorCentavos: 123,
    });
    const depois = metasRespostaSchema.parse(await (await metas(`?ownerId=${BRUNO}`)).json());
    expect(depois.totalCentavos).toBe(123);
  });

  it('vendedor define e vê só a própria meta; gestor vê todas', async () => {
    expect((await definir({ userId: ANA, valorCentavos: 5000 })).status).toBe(200);
    const minhas = metasRespostaSchema.parse(await (await metas(`?ownerId=${BRUNO}`)).json());
    expect(minhas.itens.map((m) => m.userId)).toEqual([ANA]);
    expect(minhas.totalCentavos).toBe(5000);

    sessao.id = GESTOR;
    const todas = metasRespostaSchema.parse(await (await metas()).json());
    expect(todas.itens.map((m) => m.userId)).toEqual([ANA, BRUNO]);
    const vazio = await (await metas('', '2030-01')).json();
    expect(vazio).toEqual({ mes: '2030-01', itens: [], totalCentavos: null });
  });

  it('mês ou corpo inválido é 400; usuário inexistente é 404', async () => {
    sessao.id = GESTOR;
    await esperarErro(await metas('', '2027-13'), 400, 'VALIDACAO');
    await esperarErro(await definir({ userId: ANA, valorCentavos: 1 }, 'marco'), 400, 'VALIDACAO');
    await esperarErro(await definir({ userId: ANA, valorCentavos: -1 }), 400, 'VALIDACAO');
    await esperarErro(await definir({ userId: ANA, valorCentavos: 1.5 }), 400, 'VALIDACAO');
    await esperarErro(await definir({ userId: 'ninguem', valorCentavos: 1 }), 404, 'NAO_ENCONTRADO');
  });
});

describe('fases e usuários', () => {
  it('AC-3.5-c: GET /api/fases é idêntico a FASES', async () => {
    const resposta = await getFases();
    expect(resposta.status).toBe(200);
    const dados = await resposta.json();
    expect(dados).toEqual(FASES);
    faseInfoSchema.array().parse(dados);
  });

  it('usuários: gestor lista sem senha; vendedor recebe 404', async () => {
    await esperarErro(await getUsuarios(), 404, 'NAO_ENCONTRADO');
    sessao.id = GESTOR;
    const resposta = await getUsuarios();
    expect(resposta.status).toBe(200);
    const texto = await resposta.text();
    expect(texto).not.toContain('senha');
    expect(usuariosRespostaSchema.parse(JSON.parse(texto)).itens.map((u) => u.id)).toEqual(
      expect.arrayContaining([ANA, BRUNO, GESTOR]),
    );
  });
});
