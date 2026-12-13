/** T2.2: repositórios de oportunidades, histórico e atividades contra o db_test. */
import { afterAll, beforeEach, describe, expect, expectTypeOf, it } from 'vitest';
import { resumoPipeline } from '@/domain/calculos';
import type { OportunidadeCalc } from '@/domain/tipos';
import { db } from '@/server/db';
import { listarAtividades, registrarAtividade } from '@/server/repositories/atividades';
import { listarHistorico, listarHistoricoParaTaxas } from '@/server/repositories/historico';
import {
  buscarOportunidade,
  centavosDoBanco,
  criarOportunidade,
  editarOportunidade,
  excluirOportunidade,
  ganharOportunidade,
  listarOportunidades,
  listarParaDashboard,
  moverFase,
  paraCalc,
  perderOportunidade,
  reabrirOportunidade,
  reatribuirDono,
  type Ctx,
  type NovaOportunidade,
} from '@/server/repositories/oportunidades';
import { semear } from '../../prisma/seed';
import { zerarBanco } from './setup';

const ana: Ctx = { userId: 'u-ana', role: 'VENDEDOR' };
const bruno: Ctx = { userId: 'u-bruno', role: 'VENDEDOR' };
const gestor: Ctx = { userId: 'u-gestor', role: 'GESTOR' };

const ANTES = new Date('2027-01-10T12:00:00Z');
const DEPOIS = new Date('2027-02-10T12:00:00Z');

async function preparar() {
  await zerarBanco();
  await db.user.createMany({
    data: [
      { id: ana.userId, nome: 'Ana', email: 'ana@t.local', senhaHash: 'x' },
      { id: bruno.userId, nome: 'Bruno', email: 'bruno@t.local', senhaHash: 'x' },
      { id: gestor.userId, nome: 'Gestora', email: 'g@t.local', senhaHash: 'x', role: 'GESTOR' },
      { id: 'u-inativo', nome: 'Inativo', email: 'i@t.local', senhaHash: 'x', ativo: false },
    ],
  });
  await db.empresa.createMany({
    data: [
      { id: 'e-1', nome: 'Indústria São João', criadoPorId: ana.userId },
      { id: 'e-2', nome: 'Gama Ltda', criadoPorId: ana.userId },
    ],
  });
}

async function criar(ctx: Ctx = ana, extra: Partial<NovaOportunidade> = {}) {
  const o = await criarOportunidade(
    ctx,
    { titulo: 'Projeto', empresaId: 'e-1', valorCentavos: 1000, mesExpectativa: '2027-03', ...extra },
    ANTES,
  );
  if (!o) throw new Error('não criou');
  return o;
}

const historicoDe = (id: string) =>
  db.historicoFase.findMany({ where: { oportunidadeId: id }, orderBy: { em: 'asc' } });

beforeEach(preparar);
afterAll(async () => {
  await db.$disconnect();
});

describe('criação', () => {
  it('grava o histórico de criação (RN-18, RN-30) e devolve números e nomes', async () => {
    const o = await criar(ana, { fase: 'PROPOSTA', indicadaPorEmpresaId: 'e-2' });
    expect(o).toMatchObject({
      ownerId: ana.userId,
      ownerNome: 'Ana',
      empresaNome: 'Indústria São João',
      indicadaPorEmpresaNome: 'Gama Ltda',
      valorCentavos: 1000,
      status: 'ABERTA',
      ultimaInteracaoEm: ANTES,
    });
    expect(await historicoDe(o.id)).toEqual([
      expect.objectContaining({
        deFase: null,
        paraFase: 'PROPOSTA',
        deStatus: null,
        paraStatus: 'ABERTA',
        userId: ana.userId,
        pulouFases: false,
        em: ANTES,
      }),
    ]);
  });

  it('empresa inexistente devolve null e não grava nada', async () => {
    const base = { titulo: 'x', valorCentavos: 1, mesExpectativa: '2027-03' };
    expect(await criarOportunidade(ana, { ...base, empresaId: 'nao-existe' })).toBeNull();
    expect(
      await criarOportunidade(ana, { ...base, empresaId: 'e-1', indicadaPorEmpresaId: 'nao' }),
    ).toBeNull();
    expect(await db.oportunidade.count()).toBe(0);
  });

  it('dinheiro: rejeita fração, negativo e acima de MAX_SAFE_INTEGER, na ida e na volta', async () => {
    for (const valorCentavos of [10.5, -1, Number.MAX_SAFE_INTEGER + 1]) {
      await expect(criar(ana, { valorCentavos })).rejects.toMatchObject({ codigo: 'VALIDACAO' });
    }
    const o = await criar(ana, { valorCentavos: Number.MAX_SAFE_INTEGER });
    expect(o.valorCentavos).toBe(Number.MAX_SAFE_INTEGER);
    expect(() => centavosDoBanco(BigInt(Number.MAX_SAFE_INTEGER) + BigInt(1))).toThrow(RangeError);
  });
});

describe('escopo (RN-31 a RN-33)', () => {
  it('AC-2.2-a: vendedor não enxerga nem altera a de outro; gestor enxerga', async () => {
    const { id } = await criar(ana);
    expect(await buscarOportunidade(bruno, id)).toBeNull();
    expect(await editarOportunidade(bruno, id, { titulo: 'invadida' })).toBeNull();
    expect(await moverFase(bruno, id, 'REUNIAO')).toBeNull();
    expect(await ganharOportunidade(bruno, id)).toBeNull();
    expect(await perderOportunidade(bruno, id, { motivoPerda: 'PRECO' })).toBeNull();
    expect(await reabrirOportunidade(bruno, id)).toBeNull();
    expect(await excluirOportunidade(bruno, id)).toBe(false);
    expect(await listarHistorico(bruno, id)).toBeNull();
    expect(await listarAtividades(bruno, id)).toBeNull();
    expect(await registrarAtividade(bruno, id, { tipo: 'NOTA', descricao: 'x', em: ANTES })).toBeNull();
    expect(await db.atividade.count()).toBe(0);
    expect(await historicoDe(id)).toHaveLength(1);
    expect(await buscarOportunidade(gestor, id)).toMatchObject({
      titulo: 'Projeto',
      ultimaInteracaoEm: ANTES,
    });
    expect(await buscarOportunidade(ana, id)).not.toBeNull();
  });

  it('vendedor tem o ownerId do filtro ignorado; gestor filtra ou vê o time', async () => {
    await criar(ana);
    await criar(bruno);
    const donos = async (ctx: Ctx, ownerId?: string) =>
      (await listarOportunidades(ctx, { ownerId })).map((o) => o.ownerId).sort();
    expect(await donos(ana, bruno.userId)).toEqual([ana.userId]);
    expect(await donos(ana, 'time')).toEqual([ana.userId]);
    expect(await donos(gestor)).toEqual([ana.userId, bruno.userId]);
    expect(await donos(gestor, 'time')).toEqual([ana.userId, bruno.userId]);
    expect(await donos(gestor, bruno.userId)).toEqual([bruno.userId]);
    expect((await listarParaDashboard(ana, { ownerId: bruno.userId })).map((o) => o.ownerId)).toEqual([
      ana.userId,
    ]);
    expect(await listarHistoricoParaTaxas(ana, { ownerId: bruno.userId })).toHaveLength(1);
    await expect(listarOportunidades({ userId: '', role: 'VENDEDOR' })).rejects.toThrow(
      'Contexto sem usuário',
    );
  });

  it('reatribuir dono: só gestor, e só para usuário ativo', async () => {
    const { id } = await criar(ana);
    expect(await reatribuirDono(ana, id, bruno.userId)).toBeNull();
    expect(await editarOportunidade(ana, id, { titulo: 'novo', ownerId: ana.userId })).toBeNull();
    for (const dono of ['u-inativo', 'nao-existe']) {
      await expect(reatribuirDono(gestor, id, dono)).rejects.toMatchObject({ codigo: 'VALIDACAO' });
    }
    expect(await reatribuirDono(gestor, id, bruno.userId)).toMatchObject({
      ownerId: bruno.userId,
      ownerNome: 'Bruno',
    });
    expect(await buscarOportunidade(ana, id)).toBeNull();
    expect(await buscarOportunidade(bruno, id)).not.toBeNull();
  });
});

describe('listagem', () => {
  it('filtra por status, fase, mês, empresa e texto sem acentos nem maiúsculas', async () => {
    const a = await criar(ana, { titulo: 'Licença ANUAL', fase: 'PROPOSTA', mesExpectativa: '2027-04' });
    const b = await criar(ana, { empresaId: 'e-2' });
    await ganharOportunidade(ana, b.id);
    const ids = async (filtros: Parameters<typeof listarOportunidades>[1]) =>
      (await listarOportunidades(ana, filtros)).map((o) => o.id);
    expect(await ids({ status: 'ABERTA' })).toEqual([a.id]);
    expect(await ids({ status: 'GANHA' })).toEqual([b.id]);
    expect(await ids({ fase: 'PROPOSTA' })).toEqual([a.id]);
    expect(await ids({ mes: '2027-03' })).toEqual([b.id]);
    expect(await ids({ empresaId: 'e-2' })).toEqual([b.id]);
    expect(await ids({ q: 'licenca anual' })).toEqual([a.id]);
    expect(await ids({ q: 'INDUSTRIA SAO' })).toEqual([a.id]);
    expect(await ids({ q: 'gáma' })).toEqual([b.id]);
    expect(await ids({ q: 'inexistente' })).toEqual([]);
    expect(await ids({})).toHaveLength(2);
  });

  it('dashboard recebe abertas e ganhas, sem perdidas', async () => {
    const aberta = await criar();
    const ganha = await criar();
    const perdida = await criar();
    await ganharOportunidade(ana, ganha.id);
    await perderOportunidade(ana, perdida.id, { motivoPerda: 'PRECO' });
    expect((await listarParaDashboard(ana)).map((o) => o.id).sort()).toEqual([aberta.id, ganha.id].sort());
  });

  it('AC-2.2-d: excluída some das listagens, do dashboard, das taxas e das buscas', async () => {
    const { id } = await criar();
    expect(await excluirOportunidade(ana, id)).toBe(true);
    expect(await excluirOportunidade(ana, id)).toBe(false);
    for (const ctx of [ana, gestor]) {
      expect(await listarOportunidades(ctx)).toEqual([]);
      expect(await listarParaDashboard(ctx)).toEqual([]);
      expect(await listarHistoricoParaTaxas(ctx)).toEqual([]);
      expect(await buscarOportunidade(ctx, id)).toBeNull();
      expect(await listarHistorico(ctx, id)).toBeNull();
      expect(await moverFase(ctx, id, 'REUNIAO')).toBeNull();
      expect(await registrarAtividade(ctx, id, { tipo: 'NOTA', descricao: 'x', em: ANTES })).toBeNull();
    }
    expect(await db.oportunidade.count()).toBe(1);
  });

  it('AC-2.2-e: paraCalc devolve OportunidadeCalc; seed da Ana dá o resumo dourado', async () => {
    await zerarBanco();
    await semear(db);
    const itens = (await listarParaDashboard({ userId: 'seed-user-ana', role: 'VENDEDOR' })).map(paraCalc);
    expectTypeOf(itens).toEqualTypeOf<OportunidadeCalc[]>();
    expect(resumoPipeline(itens)).toEqual({
      brutoCentavos: 64000000,
      ponderadoCentavos: 35300000,
      diferencaPct: 44.84,
      qtdAbertas: 6,
    });
  });
});

describe('fase e status', () => {
  it('AC-2.2-b: mover cria 1 histórico e atualiza ultimaInteracaoEm', async () => {
    const { id } = await criar();
    const o = await moverFase(ana, id, 'PROPOSTA', DEPOIS);
    expect(o).toMatchObject({ fase: 'PROPOSTA', ultimaInteracaoEm: DEPOIS });
    const linhas = await historicoDe(id);
    expect(linhas).toHaveLength(2);
    expect(linhas[1]).toMatchObject({
      deFase: 'PROSPECCAO',
      paraFase: 'PROPOSTA',
      deStatus: 'ABERTA',
      paraStatus: 'ABERTA',
      pulouFases: true,
      userId: ana.userId,
      em: DEPOIS,
    });
    await moverFase(gestor, id, 'NEGOCIACAO', DEPOIS);
    expect((await historicoDe(id)).filter((h) => h.paraFase === 'NEGOCIACAO')).toEqual([
      expect.objectContaining({ pulouFases: false, userId: gestor.userId }),
    ]);
  });

  it('mover para a fase atual não grava histórico nem conta como interação', async () => {
    const { id } = await criar();
    expect(await moverFase(ana, id, 'PROSPECCAO', DEPOIS)).toMatchObject({ ultimaInteracaoEm: ANTES });
    expect(await historicoDe(id)).toHaveLength(1);
  });

  it('AC-2.2-b: se o histórico falhar, a fase e o status não mudam (rollback)', async () => {
    const { id } = await criar();
    // Falha real no banco: um gatilho recusa qualquer nova linha de histórico.
    await db.$executeRawUnsafe(
      `CREATE OR REPLACE FUNCTION t22_falhar() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'falha simulada'; END $$`,
    );
    await db.$executeRawUnsafe(
      `CREATE TRIGGER t22_falha BEFORE INSERT ON "HistoricoFase" FOR EACH ROW EXECUTE FUNCTION t22_falhar()`,
    );
    try {
      await expect(moverFase(ana, id, 'PROPOSTA', DEPOIS)).rejects.toThrow();
      await expect(ganharOportunidade(ana, id, {}, DEPOIS)).rejects.toThrow();
      await expect(criar()).rejects.toThrow();
    } finally {
      await db.$executeRawUnsafe(`DROP TRIGGER t22_falha ON "HistoricoFase"`);
      await db.$executeRawUnsafe(`DROP FUNCTION t22_falhar()`);
    }
    expect(await buscarOportunidade(ana, id)).toMatchObject({
      fase: 'PROSPECCAO',
      status: 'ABERTA',
      ultimaInteracaoEm: ANTES,
    });
    expect(await historicoDe(id)).toHaveLength(1);
    expect(await db.oportunidade.count()).toBe(1);
  });

  it('ganhar usa os padrões de RN-04; reabrir limpa o fechamento e mantém a fase (RN-06)', async () => {
    const { id } = await criar(ana, { fase: 'NEGOCIACAO' });
    expect(await ganharOportunidade(ana, id, {}, DEPOIS)).toMatchObject({
      status: 'GANHA',
      valorFechadoCentavos: 1000,
      fechadaEm: DEPOIS,
      ultimaInteracaoEm: DEPOIS,
    });
    for (const acao of [
      moverFase(ana, id, 'FECHAMENTO'),
      ganharOportunidade(ana, id),
      perderOportunidade(ana, id, { motivoPerda: 'PRECO' }),
    ]) {
      await expect(acao).rejects.toMatchObject({ codigo: 'OPORTUNIDADE_NAO_ABERTA' });
    }
    expect(await reabrirOportunidade(ana, id, DEPOIS)).toMatchObject({
      status: 'ABERTA',
      fase: 'NEGOCIACAO',
      valorFechadoCentavos: null,
      fechadaEm: null,
    });
    await expect(reabrirOportunidade(ana, id)).rejects.toMatchObject({ codigo: 'OPORTUNIDADE_JA_ABERTA' });
    const linhas = await historicoDe(id);
    expect(linhas).toHaveLength(3);
    expect(linhas.map((h) => [h.deStatus, h.paraStatus])).toEqual(
      expect.arrayContaining([
        ['ABERTA', 'GANHA'],
        ['GANHA', 'ABERTA'],
      ]),
    );
    for (const h of linhas.slice(1)) expect([h.deFase, h.paraFase]).toEqual(['NEGOCIACAO', 'NEGOCIACAO']);
  });

  it('ganhar com valor e data informados; perder e reabrir limpam o motivo', async () => {
    const a = await criar();
    const fechadaEm = new Date('2027-01-31T15:00:00Z');
    expect(
      await ganharOportunidade(ana, a.id, { valorFechadoCentavos: 900, fechadaEm }, DEPOIS),
    ).toMatchObject({
      valorFechadoCentavos: 900,
      fechadaEm,
      ultimaInteracaoEm: DEPOIS,
    });
    const b = await criar();
    expect(
      await perderOportunidade(ana, b.id, { motivoPerda: 'OUTRO', detalhePerda: 'Fusão' }),
    ).toMatchObject({
      status: 'PERDIDA',
      motivoPerda: 'OUTRO',
      detalhePerda: 'Fusão',
    });
    expect(await reabrirOportunidade(ana, b.id)).toMatchObject({ motivoPerda: null, detalhePerda: null });
  });

  it('mudanças simultâneas formam uma cadeia coerente no histórico', async () => {
    const { id } = await criar();
    await Promise.all([moverFase(ana, id, 'REUNIAO'), moverFase(ana, id, 'PROPOSTA')]);
    const mudancas = (await historicoDe(id)).filter((h) => h.deFase !== null);
    const primeira = mudancas.find((h) => h.deFase === 'PROSPECCAO');
    const segunda = mudancas.find((h) => h !== primeira);
    expect(mudancas).toHaveLength(2);
    expect(segunda?.deFase).toBe(primeira?.paraFase);
    expect((await buscarOportunidade(ana, id))?.fase).toBe(segunda?.paraFase);
  });

  it('listarHistorico: do mais recente para o mais antigo, com o nome do usuário', async () => {
    const { id } = await criar();
    await moverFase(gestor, id, 'REUNIAO', DEPOIS);
    const linhas = await listarHistorico(ana, id);
    expect(linhas?.map((h) => [h.paraFase, h.userNome])).toEqual([
      ['REUNIAO', 'Gestora'],
      ['PROSPECCAO', 'Ana'],
    ]);
  });
});

describe('edição', () => {
  it('não mexe em ultimaInteracaoEm, histórico, fase nem status, mesmo se vierem no objeto', async () => {
    const { id } = await criar();
    const intrusos = { titulo: 'Novo', valorCentavos: 5000, fase: 'FECHAMENTO', status: 'GANHA' };
    expect(await editarOportunidade(ana, id, intrusos)).toMatchObject({
      titulo: 'Novo',
      valorCentavos: 5000,
      fase: 'PROSPECCAO',
      status: 'ABERTA',
      ultimaInteracaoEm: ANTES,
    });
    expect(await historicoDe(id)).toHaveLength(1);
    expect(await editarOportunidade(ana, id, { empresaId: 'nao-existe' })).toBeNull();
  });
});

describe('atividades', () => {
  it('AC-2.2-c: atualiza ultimaInteracaoEm e a próxima ação quando informada', async () => {
    const { id } = await criar(ana, { proximaAcao: 'Ligar', proximaAcaoEm: ANTES });
    const em = new Date('2027-02-09T12:00:00Z');
    const atividade = await registrarAtividade(ana, id, { tipo: 'LIGACAO', descricao: 'Falei', em }, DEPOIS);
    expect(atividade).toMatchObject({ oportunidadeId: id, userNome: 'Ana', em, createdAt: DEPOIS });
    expect(await buscarOportunidade(ana, id)).toMatchObject({
      ultimaInteracaoEm: DEPOIS,
      proximaAcao: 'Ligar',
      proximaAcaoEm: ANTES,
    });

    const proxima = new Date('2027-02-15T12:00:00Z');
    await registrarAtividade(gestor, id, {
      tipo: 'NOTA',
      descricao: 'Agendado',
      em: DEPOIS,
      proximaAcao: 'Visitar',
      proximaAcaoEm: proxima,
    });
    expect(await buscarOportunidade(ana, id)).toMatchObject({
      proximaAcao: 'Visitar',
      proximaAcaoEm: proxima,
    });
    expect((await listarAtividades(ana, id))?.map((a) => a.descricao)).toEqual(['Agendado', 'Falei']);
    expect(await historicoDe(id)).toHaveLength(1);
  });
});
