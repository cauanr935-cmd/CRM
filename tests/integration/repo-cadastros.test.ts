/** T2.3: repositórios de empresas, contatos, metas e usuários contra o db_test. */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  contatoSchema,
  empresaSchema,
  empresasRespostaSchema,
  metaSchema,
  metasRespostaSchema,
  OWNER_TIME,
  usuarioSchema,
} from '@/contracts/api';
import { db } from '@/server/db';
import { criarContato, editarContato, excluirContato, listarContatos } from '@/server/repositories/contatos';
import {
  criarEmpresa,
  editarEmpresa,
  ErroRepositorio,
  excluirEmpresa,
  listarEmpresas,
  obterEmpresa,
  type Ator,
} from '@/server/repositories/empresas';
import { bigintParaNumero, definirMeta, listarMetas } from '@/server/repositories/metas';
import { buscarUsuario, listarUsuarios } from '@/server/repositories/usuarios';
import { zerarBanco } from './setup';

const ana: Ator = { id: 'u-ana', role: 'VENDEDOR' };
const bruno: Ator = { id: 'u-bruno', role: 'VENDEDOR' };
const gestor: Ator = { id: 'u-gestor', role: 'GESTOR' };
const MES = '2027-03';

const naoEncontrado = { name: 'ErroRepositorio', codigo: 'NAO_ENCONTRADO' };

beforeEach(async () => {
  await zerarBanco();
  await db.user.createMany({
    data: [
      { id: ana.id, nome: 'Ana', email: 'ana@t.local', senhaHash: 'x', role: 'VENDEDOR' },
      { id: bruno.id, nome: 'Bruno', email: 'bruno@t.local', senhaHash: 'x', role: 'VENDEDOR' },
      { id: gestor.id, nome: 'Gestora', email: 'gestor@t.local', senhaHash: 'x', role: 'GESTOR' },
    ],
  });
});

afterAll(async () => {
  await db.$disconnect();
});

function criarOportunidade(empresaId: string, extra: { deletedAt?: Date; indicadaPorEmpresaId?: string } = {}) {
  return db.oportunidade.create({
    data: {
      titulo: 'Negócio',
      empresaId,
      ownerId: ana.id,
      valorCentavos: BigInt(100),
      mesExpectativa: MES,
      ...extra,
    },
  });
}

describe('empresas', () => {
  it('AC-2.3-a: a busca ignora maiúsculas e acentos, nos dois sentidos', async () => {
    for (const nome of ['Empresa Gama', 'Indústria São João', 'ÁGUA Viva', 'Beta']) {
      await criarEmpresa(ana, { nome });
    }
    const nomes = async (q: string) => (await listarEmpresas({ q })).itens.map((e) => e.nome);
    expect(await nomes('gama')).toEqual(['Empresa Gama']);
    expect(await nomes('GÂMA')).toEqual(['Empresa Gama']);
    expect(await nomes('industria sao joao')).toEqual(['Indústria São João']);
    expect(await nomes('água')).toEqual(['ÁGUA Viva']);
    expect(await nomes('agua')).toEqual(['ÁGUA Viva']);
    expect(await nomes('%')).toEqual([]);
    expect(await nomes('_')).toEqual([]);
  });

  it('pagina com e sem busca, com o total do filtro, e limita pageSize a 100', async () => {
    for (const nome of ['Loja C', 'Loja A', 'Outra', 'Loja B']) await criarEmpresa(ana, { nome });

    const comBusca = await listarEmpresas({ q: 'loja', page: 2, pageSize: 2 });
    expect(empresasRespostaSchema.parse(comBusca)).toMatchObject({ page: 2, pageSize: 2, total: 3 });
    expect(comBusca.itens.map((e) => e.nome)).toEqual(['Loja C']);

    const semBusca = await listarEmpresas({ pageSize: 3 });
    expect(semBusca.total).toBe(4);
    expect(semBusca.itens.map((e) => e.nome)).toEqual(['Loja A', 'Loja B', 'Loja C']);

    expect((await listarEmpresas({ q: 'loja', page: 9 })).itens).toEqual([]);
    await expect(listarEmpresas({ pageSize: 101 })).rejects.toThrow();
  });

  it('cria no nome do ator, mesmo que o corpo traga outro criador', async () => {
    const corpo = { nome: 'Alfa', segmento: 'Varejo', criadoPorId: bruno.id };
    const empresa = empresaSchema.parse(await criarEmpresa(ana, corpo));
    expect(empresa.criadoPorId).toBe(ana.id);
    expect(await obterEmpresa(empresa.id)).toEqual(empresa);
    await expect(obterEmpresa('nao-existe')).rejects.toMatchObject(naoEncontrado);
  });

  it('AC-2.3-d: só o criador ou um gestor edita e exclui empresa', async () => {
    const { id } = await criarEmpresa(ana, { nome: 'Alfa', site: 'alfa.local' });

    await expect(editarEmpresa(bruno, id, { nome: 'Invadida' })).rejects.toMatchObject(naoEncontrado);
    await expect(excluirEmpresa(bruno, id)).rejects.toMatchObject(naoEncontrado);
    expect((await obterEmpresa(id)).nome).toBe('Alfa');

    expect(await editarEmpresa(ana, id, { nome: 'Alfa 2' })).toMatchObject({ nome: 'Alfa 2', site: 'alfa.local' });
    expect(await editarEmpresa(gestor, id, { site: null })).toMatchObject({
      nome: 'Alfa 2',
      site: null,
      criadoPorId: ana.id,
    });
    await expect(editarEmpresa(gestor, 'nao-existe', { nome: 'x' })).rejects.toMatchObject(naoEncontrado);

    await excluirEmpresa(gestor, id);
    await expect(excluirEmpresa(gestor, id)).rejects.toMatchObject(naoEncontrado);
  });

  it.each([
    ['ativa', {}],
    ['excluída logicamente', { deletedAt: new Date() }],
  ])('AC-2.3-b: não exclui empresa com oportunidade %s e mantém os contatos', async (_, extra) => {
    const { id } = await criarEmpresa(ana, { nome: 'Alfa' });
    await criarContato(ana, id, { nome: 'Carla', papel: 'DECISOR' });
    await criarOportunidade(id, extra);

    const erro = await excluirEmpresa(ana, id).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroRepositorio);
    expect(erro).toMatchObject({ codigo: 'EMPRESA_COM_OPORTUNIDADES' });
    await expect(excluirEmpresa(gestor, id)).rejects.toMatchObject({ codigo: 'EMPRESA_COM_OPORTUNIDADES' });
    expect(await listarContatos(id)).toHaveLength(1);
  });

  it('ao excluir, apaga os contatos e limpa a indicação em outras oportunidades', async () => {
    const indicadora = await criarEmpresa(ana, { nome: 'Indicadora' });
    const cliente = await criarEmpresa(ana, { nome: 'Cliente' });
    await criarContato(ana, indicadora.id, { nome: 'Carla', papel: 'DECISOR' });
    await criarContato(ana, cliente.id, { nome: 'Davi', papel: 'USUARIO' });
    const oportunidade = await criarOportunidade(cliente.id, { indicadaPorEmpresaId: indicadora.id });

    await excluirEmpresa(ana, indicadora.id);

    await expect(obterEmpresa(indicadora.id)).rejects.toMatchObject(naoEncontrado);
    expect((await db.contato.findMany()).map((c) => c.nome)).toEqual(['Davi']);
    const depois = await db.oportunidade.findUniqueOrThrow({ where: { id: oportunidade.id } });
    expect(depois.indicadaPorEmpresaId).toBeNull();
  });
});

describe('contatos', () => {
  it('todos leem; só o criador da empresa ou um gestor cria, edita e exclui (AC-2.3-d, PEND-003)', async () => {
    const { id: empresaId } = await criarEmpresa(ana, { nome: 'Alfa' });
    const corpo = { nome: 'Carla', email: 'carla@alfa.local', papel: 'DECISOR' as const };

    await expect(criarContato(bruno, empresaId, corpo)).rejects.toMatchObject(naoEncontrado);
    const carla = contatoSchema.parse(await criarContato(ana, empresaId, corpo));
    const davi = await criarContato(gestor, empresaId, { nome: 'Davi', papel: 'OUTRO' });
    expect((await listarContatos(empresaId)).map((c) => c.nome)).toEqual(['Carla', 'Davi']);

    await expect(editarContato(bruno, carla.id, { nome: 'Invadida' })).rejects.toMatchObject(naoEncontrado);
    await expect(excluirContato(bruno, carla.id)).rejects.toMatchObject(naoEncontrado);
    expect(await editarContato(ana, carla.id, { cargo: 'CFO' })).toMatchObject({
      nome: 'Carla',
      cargo: 'CFO',
      email: 'carla@alfa.local',
    });
    expect(await editarContato(gestor, carla.id, { email: null })).toMatchObject({ email: null, cargo: 'CFO' });

    await excluirContato(ana, carla.id);
    await excluirContato(gestor, davi.id);
    expect(await listarContatos(empresaId)).toEqual([]);
  });

  it('empresa ou contato inexistente → NAO_ENCONTRADO', async () => {
    await expect(listarContatos('nao-existe')).rejects.toMatchObject(naoEncontrado);
    await expect(criarContato(gestor, 'nao-existe', { nome: 'x', papel: 'OUTRO' })).rejects.toMatchObject(
      naoEncontrado,
    );
    await expect(editarContato(gestor, 'nao-existe', { nome: 'x' })).rejects.toMatchObject(naoEncontrado);
    await expect(excluirContato(gestor, 'nao-existe')).rejects.toMatchObject(naoEncontrado);
  });
});

describe('metas', () => {
  it('AC-2.3-c: definir de novo altera a mesma linha de (userId, mes), inclusive em paralelo', async () => {
    const criada = await definirMeta(ana, MES, { userId: ana.id, valorCentavos: 100 });
    expect(metaSchema.parse(criada)).toEqual({ userId: ana.id, userNome: 'Ana', mes: MES, valorCentavos: 100 });
    expect((await definirMeta(gestor, MES, { userId: ana.id, valorCentavos: 200 })).valorCentavos).toBe(200);
    expect(await db.meta.count()).toBe(1);

    await Promise.all(
      [1, 2, 3, 4, 5].map((n) => definirMeta(bruno, MES, { userId: bruno.id, valorCentavos: n })),
    );
    await definirMeta(ana, '2027-04', { userId: ana.id, valorCentavos: 300 });
    expect(await db.meta.count()).toBe(3);
  });

  it('vendedor não define a meta de outro; usuário inexistente → NAO_ENCONTRADO', async () => {
    await expect(definirMeta(ana, MES, { userId: bruno.id, valorCentavos: 1 })).rejects.toMatchObject(naoEncontrado);
    await expect(definirMeta(gestor, MES, { userId: 'nao-existe', valorCentavos: 1 })).rejects.toMatchObject(
      naoEncontrado,
    );
    expect(await db.meta.count()).toBe(0);
  });

  it('converte BigInt sem perder precisão e recusa valores inválidos', async () => {
    const maximo = Number.MAX_SAFE_INTEGER;
    expect((await definirMeta(ana, MES, { userId: ana.id, valorCentavos: maximo })).valorCentavos).toBe(maximo);
    expect((await listarMetas(ana, MES)).totalCentavos).toBe(maximo);
    for (const valorCentavos of [-1, 1.5, Number.NaN, maximo + 1]) {
      await expect(definirMeta(ana, MES, { userId: ana.id, valorCentavos })).rejects.toMatchObject({
        codigo: 'VALIDACAO',
      });
    }
    expect(() => bigintParaNumero(BigInt(maximo) + BigInt(1))).toThrow();
  });

  it('o vendedor vê só a própria; o gestor vê o time ou filtra', async () => {
    await definirMeta(gestor, MES, { userId: ana.id, valorCentavos: 40000000 });
    await definirMeta(gestor, MES, { userId: bruno.id, valorCentavos: 15000000 });

    for (const ownerId of [undefined, bruno.id, OWNER_TIME]) {
      const resposta = await listarMetas(ana, MES, ownerId);
      expect(resposta.itens.map((m) => m.userId)).toEqual([ana.id]);
      expect(resposta.totalCentavos).toBe(40000000);
    }
    for (const ownerId of [undefined, OWNER_TIME]) {
      const time = metasRespostaSchema.parse(await listarMetas(gestor, MES, ownerId));
      expect(time.itens.map((m) => m.userNome)).toEqual(['Ana', 'Bruno']);
      expect(time.totalCentavos).toBe(55000000);
    }
    expect((await listarMetas(gestor, MES, bruno.id)).totalCentavos).toBe(15000000);
    expect(await listarMetas(gestor, '2030-01')).toEqual({ mes: '2030-01', itens: [], totalCentavos: null });
  });
});

describe('usuarios', () => {
  it('só o gestor lista, sem o hash da senha', async () => {
    await expect(listarUsuarios(ana)).rejects.toMatchObject(naoEncontrado);
    const usuarios = await listarUsuarios(gestor);
    expect(usuarios.map((u) => u.nome)).toEqual(['Ana', 'Bruno', 'Gestora']);
    for (const u of usuarios) expect(usuarioSchema.strict().parse(u)).toEqual(u);
    expect(await buscarUsuario(ana.id)).not.toHaveProperty('senhaHash');
    expect(await buscarUsuario('nao-existe')).toBeNull();
  });
});
