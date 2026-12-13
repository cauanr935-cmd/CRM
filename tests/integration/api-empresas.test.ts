/** T3.2: API de empresas e contatos (AC-3.2-a/b/c), chamando os route handlers com Request real. */
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as contato from '@/app/api/contatos/[id]/route';
import * as contatos from '@/app/api/empresas/[id]/contatos/route';
import * as empresa from '@/app/api/empresas/[id]/route';
import * as empresas from '@/app/api/empresas/route';
import {
  contatoSchema,
  contatosRespostaSchema,
  empresaDetalheSchema,
  empresaSchema,
  empresasRespostaSchema,
  erroSchema,
  papelContatoSchema,
} from '@/contracts/api';
import { db } from '@/server/db';
import { semear } from '../../prisma/seed';
import { zerarBanco } from './setup';

const sessao = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock('@/server/auth/nextauth', () => ({
  auth: async () => (sessao.userId ? { user: { id: sessao.userId } } : null),
}));

const ANA = 'seed-user-ana';
const BRUNO = 'seed-user-bruno';
const GESTOR = 'seed-user-gestor';

const req = (caminho: string, method = 'GET', corpo?: unknown) =>
  new Request(`http://t${caminho}`, {
    method,
    body: corpo === undefined ? undefined : typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const listar = (query = '') => empresas.GET(req(`/api/empresas${query}`));
const criar = (corpo: unknown) => empresas.POST(req('/api/empresas', 'POST', corpo));
const obter = (id: string) => empresa.GET(req(`/api/empresas/${id}`), ctx(id));
const editar = (id: string, corpo: unknown) =>
  empresa.PATCH(req(`/api/empresas/${id}`, 'PATCH', corpo), ctx(id));
const excluir = (id: string) => empresa.DELETE(req(`/api/empresas/${id}`, 'DELETE'), ctx(id));
const listarContatos = (id: string) => contatos.GET(req(`/api/empresas/${id}/contatos`), ctx(id));
const criarContato = (id: string, corpo: unknown) =>
  contatos.POST(req(`/api/empresas/${id}/contatos`, 'POST', corpo), ctx(id));
const editarContato = (id: string, corpo: unknown) =>
  contato.PATCH(req(`/api/contatos/${id}`, 'PATCH', corpo), ctx(id));
const excluirContato = (id: string) => contato.DELETE(req(`/api/contatos/${id}`, 'DELETE'), ctx(id));

async function esperarErro(resposta: Response, status: number, code: string) {
  expect(resposta.status).toBe(status);
  expect(erroSchema.parse(await resposta.json()).error.code).toBe(code);
}

async function novaEmpresa(nome = 'Acme') {
  const resposta = await criar({ nome });
  expect(resposta.status).toBe(201);
  return empresaSchema.parse(await resposta.json());
}

beforeEach(async () => {
  await zerarBanco();
  await semear(db);
  sessao.userId = ANA;
});
afterAll(async () => {
  await db.$disconnect();
});

describe('sessão', () => {
  it('sem sessão, todas as rotas devolvem 401', async () => {
    sessao.userId = null;
    const respostas = await Promise.all([
      listar(),
      criar({ nome: 'X' }),
      obter('x'),
      editar('x', {}),
      excluir('x'),
      listarContatos('x'),
      criarContato('x', { nome: 'X', papel: 'DECISOR' }),
      editarContato('x', {}),
      excluirContato('x'),
    ]);
    for (const resposta of respostas) await esperarErro(resposta, 401, 'NAO_AUTENTICADO');
  });
});

describe('empresas', () => {
  it('AC-3.2-a: cria, lê, edita e exclui', async () => {
    const criada = await novaEmpresa('Zeta Nova');
    expect(criada.criadoPorId).toBe(ANA);

    const detalhe = await obter(criada.id);
    expect(detalhe.status).toBe(200);
    expect(empresaDetalheSchema.parse(await detalhe.json())).toMatchObject({
      nome: 'Zeta Nova',
      oportunidades: [],
    });

    const editada = await editar(criada.id, { segmento: 'Varejo' });
    expect(editada.status).toBe(200);
    expect(empresaSchema.parse(await editada.json())).toMatchObject({ nome: 'Zeta Nova', segmento: 'Varejo' });

    const excluida = await excluir(criada.id);
    expect(excluida.status).toBe(204);
    expect(await excluida.text()).toBe('');
    await esperarErro(await obter(criada.id), 404, 'NAO_ENCONTRADO');
  });

  it('AC-3.2-a: pagina com page e pageSize, e busca por q', async () => {
    await novaEmpresa('Ágil Um');
    await novaEmpresa('Ágil Dois');
    const total = await db.empresa.count();

    const pagina = async (query: string) => {
      const resposta = await listar(query);
      expect(resposta.status).toBe(200);
      return empresasRespostaSchema.parse(await resposta.json());
    };
    const p1 = await pagina('?page=1&pageSize=2');
    const p2 = await pagina('?page=2&pageSize=2');
    expect(p1).toMatchObject({ page: 1, pageSize: 2, total });
    expect(p1.itens).toHaveLength(2);
    expect(p2.itens.map((e) => e.id)).not.toEqual(p1.itens.map((e) => e.id));
    expect((await pagina('?pageSize=100')).itens).toHaveLength(total);
    expect((await pagina('?q=agil')).total).toBe(2);
    expect(await pagina('')).toMatchObject({ page: 1, pageSize: 20 });
  });

  it.each(['?pageSize=101', '?pageSize=0', '?page=0', '?page=abc'])('%s → 400', async (query) => {
    await esperarErro(await listar(query), 400, 'VALIDACAO');
  });

  it('entrada inválida → 400', async () => {
    await esperarErro(await criar({}), 400, 'VALIDACAO');
    await esperarErro(await criar({ nome: '  ' }), 400, 'VALIDACAO');
    await esperarErro(await criar({ nome: 'A', criadoPorId: BRUNO }), 400, 'VALIDACAO');
    await esperarErro(await criar('{'), 400, 'VALIDACAO');
    const { id } = await novaEmpresa();
    await esperarErro(await editar(id, { nome: '' }), 400, 'VALIDACAO');
  });

  it('só o criador ou o gestor edita e exclui; os demais recebem 404 (RN-31)', async () => {
    const { id } = await novaEmpresa();
    sessao.userId = BRUNO;
    expect((await obter(id)).status).toBe(200);
    await esperarErro(await editar(id, { nome: 'Outra' }), 404, 'NAO_ENCONTRADO');
    await esperarErro(await excluir(id), 404, 'NAO_ENCONTRADO');
    sessao.userId = GESTOR;
    expect((await editar(id, { nome: 'Outra' })).status).toBe(200);
    expect((await excluir(id)).status).toBe(204);
  });

  it('AC-3.2-b: DELETE de empresa com oportunidades → 409', async () => {
    const { empresaId } = await db.oportunidade.findFirstOrThrow({ where: { ownerId: ANA } });
    sessao.userId = GESTOR;
    await esperarErro(await excluir(empresaId), 409, 'EMPRESA_COM_OPORTUNIDADES');
    expect((await obter(empresaId)).status).toBe(200);
  });
});

describe('contatos', () => {
  it('AC-3.2-a: cria, lista, edita e exclui', async () => {
    const { id } = await novaEmpresa();
    const resposta = await criarContato(id, { nome: 'Carla', papel: 'DECISOR', email: 'carla@acme.test' });
    expect(resposta.status).toBe(201);
    const criado = contatoSchema.parse(await resposta.json());
    expect(criado.empresaId).toBe(id);

    const lista = await listarContatos(id);
    expect(lista.status).toBe(200);
    expect(contatosRespostaSchema.parse(await lista.json()).itens).toEqual([criado]);

    const editado = await editarContato(criado.id, { cargo: 'Diretora' });
    expect(editado.status).toBe(200);
    expect(contatoSchema.parse(await editado.json())).toMatchObject({ nome: 'Carla', cargo: 'Diretora' });

    expect((await excluirContato(criado.id)).status).toBe(204);
    await esperarErro(await excluirContato(criado.id), 404, 'NAO_ENCONTRADO');
  });

  it('AC-3.2-c: papel aceita só os 5 valores do enum', async () => {
    const { id } = await novaEmpresa();
    expect(papelContatoSchema.options).toHaveLength(5);
    for (const papel of papelContatoSchema.options) {
      expect((await criarContato(id, { nome: papel, papel })).status).toBe(201);
    }
    await esperarErro(await criarContato(id, { nome: 'X', papel: 'CHEFE' }), 400, 'VALIDACAO');
    await esperarErro(await criarContato(id, { nome: 'X' }), 400, 'VALIDACAO');
    const { id: contatoId } = await db.contato.findFirstOrThrow({ where: { empresaId: id } });
    await esperarErro(await editarContato(contatoId, { papel: 'CHEFE' }), 400, 'VALIDACAO');
  });

  it('terceiro lê, mas não altera (RN-31); inexistente → 404', async () => {
    const { id } = await novaEmpresa();
    const criado = contatoSchema.parse(
      await (await criarContato(id, { nome: 'Carla', papel: 'USUARIO' })).json(),
    );
    sessao.userId = BRUNO;
    expect((await listarContatos(id)).status).toBe(200);
    await esperarErro(await criarContato(id, { nome: 'Y', papel: 'OUTRO' }), 404, 'NAO_ENCONTRADO');
    await esperarErro(await editarContato(criado.id, { nome: 'Y' }), 404, 'NAO_ENCONTRADO');
    await esperarErro(await excluirContato(criado.id), 404, 'NAO_ENCONTRADO');
    await esperarErro(await listarContatos('nao-existe'), 404, 'NAO_ENCONTRADO');
  });
});
