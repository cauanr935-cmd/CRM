/** T2.5: serviços contra o db_test, com os critérios AC-2.5-a/b/d e o relógio injetado. */
import { readFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  acoesHojeRespostaSchema,
  atividadesRespostaSchema,
  dashboardRespostaSchema,
  empresaDetalheSchema,
  historicoRespostaSchema,
  metaReversaRespostaSchema,
  oportunidadesRespostaSchema,
  usuariosRespostaSchema,
} from '@/contracts/api';
import { db } from '@/server/db';
import { obterDashboard } from '@/server/services/dashboard';
import { obterEmpresaDetalhe } from '@/server/services/empresas';
import { listarFases } from '@/server/services/fases';
import { exportarPipeline, importarPipeline, type LinhaCsv } from '@/server/services/importExport';
import { simularMetaReversa } from '@/server/services/metaReversa';
import {
  criarAtividade,
  criarOportunidade,
  excluirOportunidade,
  ganharOportunidade,
  listarAcoesHoje,
  listarAtividades,
  listarHistorico,
  listarOportunidades,
  moverFase,
  obterOportunidade,
  perderOportunidade,
  reabrirOportunidade,
} from '@/server/services/oportunidades';
import { listarUsuarios } from '@/server/services/usuarios';
import { semear } from '../../prisma/seed';
import { zerarBanco } from './setup';

const ana = { id: 'seed-user-ana', role: 'VENDEDOR' } as const;
const bruno = { id: 'seed-user-bruno', role: 'VENDEDOR' } as const;
const gestor = { id: 'seed-user-gestor', role: 'GESTOR' } as const;

const AGORA = new Date('2027-03-10T15:00:00-03:00');
const RESUMO_DO_LIVRO = {
  brutoCentavos: 64000000,
  ponderadoCentavos: 35300000,
  diferencaPct: 44.84,
  qtdAbertas: 6,
};
const id = (chave: string) => `seed-oportunidade-${chave}`;

beforeEach(async () => {
  await zerarBanco();
  await semear(db, AGORA);
});
afterAll(async () => {
  await db.$disconnect();
});

describe('dashboard', () => {
  it('AC-2.5-a: a Ana vê o resumo do teste dourado', async () => {
    const d = await obterDashboard(ana, {}, AGORA);
    dashboardRespostaSchema.parse(d);
    expect(d.resumo).toEqual(RESUMO_DO_LIVRO);
    expect(d.mes).toBe('2027-03');
    expect(d.forecast.metaCentavos).toBe(40000000);
    expect(d.porVendedor).toBeNull();
  });

  it('AC-2.5-d: o time soma Ana e Bruno; vendedor não escolhe outro dono', async () => {
    const [time, daAna, doBruno] = await Promise.all([
      obterDashboard(gestor, { ownerId: 'time' }, AGORA),
      obterDashboard(gestor, { ownerId: ana.id }, AGORA),
      obterDashboard(gestor, { ownerId: bruno.id }, AGORA),
    ]);
    dashboardRespostaSchema.parse(time);
    expect(time.resumo.brutoCentavos).toBe(daAna.resumo.brutoCentavos + doBruno.resumo.brutoCentavos);
    expect(time.resumo.qtdAbertas).toBe(10);
    expect(time.forecast.metaCentavos).toBe(55000000);
    expect(time.porVendedor?.map((v) => v.nome)).toEqual(['Ana', 'Bruno']);
    expect(time.porVendedor?.[0].resumo).toEqual(RESUMO_DO_LIVRO);
    expect(daAna.porVendedor).toBeNull();

    const intrometido = await obterDashboard(ana, { ownerId: bruno.id }, AGORA);
    expect(intrometido.resumo).toEqual(RESUMO_DO_LIVRO);
    const lista = await listarOportunidades(ana, { ownerId: bruno.id }, AGORA);
    expect(new Set(lista.itens.map((o) => o.ownerId))).toEqual(new Set([ana.id]));
  });

  it('gestor pedindo usuário inexistente recebe NAO_ENCONTRADO', async () => {
    await expect(obterDashboard(gestor, { ownerId: 'ninguem' }, AGORA)).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
  });

  it('alertas por oportunidade trazem título e empresa', async () => {
    const { alertas } = await obterDashboard(ana, {}, AGORA);
    expect(alertas).toContainEqual(
      expect.objectContaining({
        codigo: 'SEM_PROXIMO_PASSO',
        oportunidadeId: id('delta'),
        oportunidadeTitulo: 'Consultoria de processos',
        empresaNome: 'Empresa Delta',
      }),
    );
  });
});

describe('oportunidades', () => {
  it('lista com resumo, porFase e itens calculados', async () => {
    const r = await listarOportunidades(ana, { status: 'ABERTA', fase: 'NEGOCIACAO' }, AGORA);
    oportunidadesRespostaSchema.parse(r);
    expect(r.itens.map((o) => o.empresaNome).sort()).toEqual(['Empresa Delta', 'Empresa Gama']);
    expect(r.resumo).toMatchObject({ brutoCentavos: 21000000, ponderadoCentavos: 10500000 });
    expect(r.porFase).toHaveLength(6);
    expect(r.itens[0].probabilidade).toBe(50);
  });

  it('AC-2.5-b: pular fases exige confirmação e fica no histórico', async () => {
    await expect(moverFase(ana, id('alpha'), { fase: 'PROPOSTA' }, AGORA)).rejects.toMatchObject({
      codigo: 'PULO_NAO_CONFIRMADO',
    });
    expect((await obterOportunidade(ana, id('alpha'), AGORA)).fase).toBe('PROSPECCAO');

    const movida = await moverFase(ana, id('alpha'), { fase: 'PROPOSTA', confirmarPulo: true }, AGORA);
    expect(movida).toMatchObject({ fase: 'PROPOSTA', probabilidade: 25, ponderadoCentavos: 1250000 });
    const historico = await listarHistorico(ana, id('alpha'));
    historicoRespostaSchema.parse(historico);
    expect(historico.itens[0]).toMatchObject({ paraFase: 'PROPOSTA', pulouFases: true, userNome: 'Ana' });
  });

  it('outro dono e excluída são NAO_ENCONTRADO em todas as operações', async () => {
    const erro = { codigo: 'NAO_ENCONTRADO' };
    await expect(obterOportunidade(bruno, id('alpha'), AGORA)).rejects.toMatchObject(erro);
    await expect(moverFase(bruno, id('alpha'), { fase: 'REUNIAO' }, AGORA)).rejects.toMatchObject(erro);
    await expect(listarHistorico(bruno, id('alpha'))).rejects.toMatchObject(erro);
    await expect(listarAtividades(bruno, id('alpha'))).rejects.toMatchObject(erro);
    await expect(excluirOportunidade(bruno, id('alpha'), AGORA)).rejects.toMatchObject(erro);
    await excluirOportunidade(ana, id('alpha'), AGORA);
    await expect(obterOportunidade(ana, id('alpha'), AGORA)).rejects.toMatchObject(erro);
  });

  it('ganhar, reabrir e perder', async () => {
    const ganha = await ganharOportunidade(ana, id('prime'), {}, AGORA);
    expect(ganha).toMatchObject({ status: 'GANHA', valorFechadoCentavos: 10000000, alertas: [] });
    await expect(ganharOportunidade(ana, id('prime'), {}, AGORA)).rejects.toMatchObject({
      codigo: 'OPORTUNIDADE_NAO_ABERTA',
    });
    expect((await obterDashboard(ana, {}, AGORA)).forecast.realizadoCentavos).toBe(10000000);
    expect((await reabrirOportunidade(ana, id('prime'), AGORA)).status).toBe('ABERTA');
    await expect(reabrirOportunidade(ana, id('prime'), AGORA)).rejects.toMatchObject({
      codigo: 'OPORTUNIDADE_JA_ABERTA',
    });
    await expect(perderOportunidade(ana, id('prime'), { motivoPerda: 'OUTRO' }, AGORA)).rejects.toMatchObject({
      codigo: 'VALIDACAO',
    });
    const perdida = await perderOportunidade(ana, id('prime'), { motivoPerda: 'PRECO' }, AGORA);
    expect(perdida).toMatchObject({ status: 'PERDIDA', motivoPerda: 'PRECO' });
  });

  it('atividade com próxima ação atualiza a oportunidade', async () => {
    const atividade = await criarAtividade(
      ana,
      id('delta'),
      { tipo: 'LIGACAO', descricao: 'Liguei', em: AGORA.toISOString(), proximaAcaoEm: '2027-03-11T10:00:00-03:00' },
      AGORA,
    );
    expect(atividade.userNome).toBe('Ana');
    atividadesRespostaSchema.parse(await listarAtividades(ana, id('delta')));
    const depois = await obterOportunidade(ana, id('delta'), AGORA);
    expect(depois.proximaAcaoEm).toBe('2027-03-11T13:00:00.000Z');
    expect(depois.alertas).toEqual([]);
  });

  it('criar com empresa inexistente é NAO_ENCONTRADO', async () => {
    await expect(
      criarOportunidade(ana, { titulo: 'x', empresaId: 'nada', valorCentavos: 1, mesExpectativa: '2027-04' }, AGORA),
    ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  });
});

describe('ações de hoje', () => {
  const agendar = (chave: string, quando: string | null) =>
    db.oportunidade.update({
      where: { id: id(chave) },
      data: { proximaAcaoEm: quando === null ? null : new Date(quando) },
    });

  beforeEach(async () => {
    await agendar('alpha', '2027-03-10T23:59:00-03:00'); // Prospecção, hoje
    await agendar('beta', '2027-03-10T00:00:00-03:00'); // hoje, sem hora
    await agendar('gama', '2027-03-11T00:00:00-03:00'); // amanhã
    await agendar('omega', '2027-03-10T09:00:00-03:00'); // hoje, já passou
    await agendar('prime', '2027-03-09T00:00:00-03:00'); // ontem, sem hora
  });

  it('traz o que vence até o fim de hoje e o que está sem próximo passo, sem repetir', async () => {
    const r = await listarAcoesHoje(ana, {}, AGORA);
    acoesHojeRespostaSchema.parse(r);
    expect(r.itens.map((o) => o.id)).toEqual(
      ['delta', 'prime', 'beta', 'omega', 'alpha'].map((c) => id(c)),
    );
    const codigos = (chave: string) => r.itens.find((o) => o.id === id(chave))!.alertas.map((a) => a.codigo);
    expect(codigos('beta')).not.toContain('SEM_PROXIMO_PASSO');
    expect(codigos('omega')).toContain('SEM_PROXIMO_PASSO');
    expect(codigos('prime')).toContain('SEM_PROXIMO_PASSO');
  });

  it('a ação sem hora de hoje vale até o último instante do dia', async () => {
    const fim = await obterOportunidade(ana, id('beta'), new Date('2027-03-10T23:59:59.999-03:00'));
    expect(fim.alertas.map((a) => a.codigo)).not.toContain('SEM_PROXIMO_PASSO');
    const virou = await obterOportunidade(ana, id('beta'), new Date('2027-03-11T00:00:00-03:00'));
    expect(virou.alertas.map((a) => a.codigo)).toContain('SEM_PROXIMO_PASSO');
  });

  it('respeita o escopo', async () => {
    const todas = await listarAcoesHoje(gestor, {}, AGORA);
    expect(todas.itens.map((o) => o.ownerId)).toContain(bruno.id);
    const daAna = await listarAcoesHoje(ana, { ownerId: bruno.id }, AGORA);
    expect(new Set(daAna.itens.map((o) => o.ownerId))).toEqual(new Set([ana.id]));
  });
});

describe('meta reversa, empresas, usuários e fases', () => {
  const livro = {
    metaCentavos: 10000000,
    ticketMedioCentavos: 2500000,
    taxaPropostaVenda: 25,
    taxaReuniaoProposta: 50,
    taxaProspectReuniao: 30,
  };

  it('necessário, atual, lacuna e taxas sugeridas', async () => {
    await ganharOportunidade(bruno, id('duna'), {}, AGORA);
    const r = await simularMetaReversa(ana, livro, {}, AGORA);
    metaReversaRespostaSchema.parse(r);
    expect(r.necessario).toEqual({ vendas: 4, propostas: 16, reunioes: 32, prospects: 107 });
    expect(r.atual).toEqual({ prospects: 6, reunioes: 5, propostas: 4, ganhasNoMes: 0 });
    expect(r.lacuna).toEqual({ prospects: 101, reunioes: 27, propostas: 12, fechamentos: 4 });
    expect(r.taxasSugeridas.fonte).toBe('padrao_livro');
    const time = await simularMetaReversa(gestor, { ...livro, metaCentavos: 0 }, {}, AGORA);
    expect(time.atual.ganhasNoMes).toBe(1);
    expect(time.lacuna.fechamentos).toBe(0);
  });

  it('detalhe da empresa só com o que está no escopo', async () => {
    const daAna = await obterEmpresaDetalhe(ana, 'seed-empresa-alpha', AGORA);
    empresaDetalheSchema.parse(daAna);
    expect(daAna.totais.brutoCentavos).toBe(5000000);
    const doBruno = await obterEmpresaDetalhe(bruno, 'seed-empresa-alpha', AGORA);
    expect(doBruno.oportunidades).toEqual([]);
    expect(doBruno.totais.qtdAbertas).toBe(0);
  });

  it('usuários só para gestor, sem hash; fases na ordem', async () => {
    const r = await listarUsuarios(gestor);
    usuariosRespostaSchema.parse(r);
    expect(Object.keys(r.itens[0])).not.toContain('senhaHash');
    await expect(listarUsuarios(ana)).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
    expect(listarFases().map((f) => f.ordem)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('importação e exportação', () => {
  /** Leitor mínimo, só para o fixture (sem aspas); o de verdade é da T3.6. */
  const ler = (texto: string): LinhaCsv[] =>
    texto
      .replace(/^﻿/, '')
      .split(/\r?\n/)
      .map((l, i) => ({ linha: i + 1, celulas: l.split(';') }));
  const fixture = ler(readFileSync('fixtures/import-exemplo.csv', 'utf8'));
  const novo = { id: 'u-novo', role: 'VENDEDOR' } as const;
  const outro = { id: 'u-outro', role: 'VENDEDOR' } as const;

  beforeEach(async () => {
    await db.user.createMany({
      data: [novo, outro].map((u) => ({ id: u.id, nome: u.id, email: `${u.id}@t.local`, senhaHash: 'x' })),
    });
  });

  it('importa o fixture, reaproveita empresas e aponta a linha inválida', async () => {
    const antes = await db.empresa.count();
    const r = await importarPipeline(novo, fixture, AGORA);
    expect(r.criadas).toBe(6);
    expect(r.erros).toEqual([{ linha: 5, motivo: 'Fase desconhecida: "Pós-venda".' }]);
    expect(await db.empresa.count()).toBe(antes);
    expect((await obterDashboard(novo, {}, AGORA)).resumo).toEqual(RESUMO_DO_LIVRO);
  });

  it('exportar e reimportar mantém os totais', async () => {
    const csv = await exportarPipeline(ana);
    expect(csv.startsWith('﻿Empresa;Valor (R$);Fase;')).toBe(true);
    expect(csv).toContain('Empresa Omega;200.000,00;Neg. Avançada;');
    expect(csv).toContain(';75%;150.000,00');
    expect(await importarPipeline(novo, ler(csv), AGORA)).toEqual({ criadas: 6, erros: [] });
    expect((await obterDashboard(novo, {}, AGORA)).resumo).toEqual(RESUMO_DO_LIVRO);
  });

  it('nome com separador ou início de fórmula sai protegido e volta igual', async () => {
    await db.empresa.update({ where: { id: 'seed-empresa-alpha' }, data: { nome: '=1+1; "A"' } });
    const csv = await exportarPipeline(ana);
    expect(csv).toContain(`"'=1+1; ""A""";`);
  });

  it('recusa cabeçalho errado e arquivo grande demais; linhas ruins não interrompem', async () => {
    const invalido = { codigo: 'ARQUIVO_INVALIDO' };
    await expect(importarPipeline(novo, [], AGORA)).rejects.toMatchObject(invalido);
    await expect(importarPipeline(novo, fixture.slice(1), AGORA)).rejects.toMatchObject(invalido);
    const muitas = Array.from({ length: 5001 }, (_, i) => ({ linha: i + 2, celulas: ['x'] }));
    await expect(importarPipeline(novo, [fixture[0], ...muitas], AGORA)).rejects.toMatchObject(invalido);

    const r = await importarPipeline(
      novo,
      [
        fixture[0],
        { linha: 2, celulas: ['', '1', 'Proposta', '03/2027'] },
        { linha: 3, celulas: ['A', 'abc', 'Proposta', '03/2027'] },
        { linha: 4, celulas: ['A', '1', 'Proposta', '13/2027'] },
        { linha: 5, celulas: ['', '', '', ''] },
        { linha: 6, celulas: ['Nova Ltda', '1', 'neg avancada', 'março/2027'] },
        { linha: 7, celulas: ['NOVA LTDA', '2', 'Proposta', '2027-03'] },
      ],
      AGORA,
    );
    expect(r.criadas).toBe(2);
    expect(r.erros.map((e) => e.linha)).toEqual([2, 3, 4]);
    expect(await db.empresa.count({ where: { criadoPorId: novo.id } })).toBe(1);
  });
});
