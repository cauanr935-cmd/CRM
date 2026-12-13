import { describe, expect, it } from 'vitest';
import livro from '../../fixtures/livro-cap2.json';
import reversa from '../../fixtures/livro-meta-reversa.json';
import {
  calcularMetaReversa,
  ErroValidacaoMetaReversa,
  lacunaFechamentos,
  taxasHistoricas,
  volumeAtual,
  type EntradaMetaReversa,
} from './metaReversa';
import type { Fase } from './fases';
import type { HistoricoCalc, OportunidadeCalc, Status } from './tipos';

const HOJE = new Date('2027-03-15T12:00:00-03:00');
const DIA = 24 * 60 * 60 * 1000;
const PADRAO = { taxaPropostaVenda: 25, taxaReuniaoProposta: 50, taxaProspectReuniao: 30 };

const op = (dados: Partial<OportunidadeCalc>): OportunidadeCalc => ({
  id: 'o',
  valorCentavos: 100,
  fase: 'PROSPECCAO',
  status: 'ABERTA',
  mesExpectativa: '2027-03',
  ultimaInteracaoEm: HOJE,
  ownerId: 'u',
  ...dados,
});

const linha = (
  oportunidadeId: string,
  paraFase: Fase | null,
  paraStatus: Status | null = null,
  diasAtras = 10,
  deFase: Fase | null = null,
): HistoricoCalc => ({
  oportunidadeId,
  deFase,
  paraFase,
  paraStatus,
  em: new Date(HOJE.getTime() - diasAtras * DIA),
});

const varias = (n: number, fase: Fase, prefixo: string, diasAtras = 10) =>
  Array.from({ length: n }, (_, i) => linha(`${prefixo}${i}`, fase, null, diasAtras));

describe('@etapa1 calcularMetaReversa', () => {
  const base = reversa.entrada;

  it('AC-1.3-a: exemplo do livro', () => {
    expect(calcularMetaReversa(base)).toEqual(reversa.esperado);
  });

  it('AC-1.3-b: não sofre com arredondamento de float', () => {
    const e = {
      metaCentavos: 210,
      ticketMedioCentavos: 10,
      taxaPropostaVenda: 70,
      taxaReuniaoProposta: 100,
      taxaProspectReuniao: 100,
    };
    expect(calcularMetaReversa(e)).toEqual({ vendas: 21, propostas: 30, reunioes: 30, prospects: 30 });
  });

  it('meta zero pede volume zero; taxas nos limites são aceitas', () => {
    expect(calcularMetaReversa({ ...base, metaCentavos: 0 })).toEqual({
      vendas: 0,
      propostas: 0,
      reunioes: 0,
      prospects: 0,
    });
    expect(
      calcularMetaReversa({ ...base, taxaPropostaVenda: 1, taxaReuniaoProposta: 100 }).propostas,
    ).toBe(400);
  });

  const invalidos: Array<[keyof EntradaMetaReversa, number]> = [
    ['metaCentavos', -1],
    ['metaCentavos', 1.5],
    ['ticketMedioCentavos', 0],
    ['ticketMedioCentavos', -10],
    ['ticketMedioCentavos', 2.5],
    ['taxaPropostaVenda', 0],
    ['taxaReuniaoProposta', 101],
    ['taxaProspectReuniao', 30.5],
    ['taxaProspectReuniao', Number.NaN],
  ];
  it.each(invalidos)('AC-1.3-c: %s = %s indica o campo', (campo, valor) => {
    let erro: unknown;
    try {
      calcularMetaReversa({ ...base, [campo]: valor });
    } catch (e) {
      erro = e;
    }
    expect(erro).toBeInstanceOf(ErroValidacaoMetaReversa);
    expect(erro).toMatchObject({ campo });
  });
});

describe('@etapa1 volumeAtual', () => {
  it('AC-1.3-d: dataset do livro', () => {
    const os = livro.oportunidades.map((o) =>
      op({ valorCentavos: o.valorCentavos, fase: o.fase as Fase, status: o.status as Status }),
    );
    expect(volumeAtual(os, '2027-03')).toEqual({ prospects: 6, reunioes: 5, propostas: 4, ganhasNoMes: 0 });
  });

  it('ignora fechadas no volume e conta ganhas do mês no fuso de São Paulo', () => {
    const os = [
      op({ status: 'PERDIDA', fase: 'FECHAMENTO' }),
      op({ status: 'GANHA', fechadaEm: new Date('2027-04-01T01:00:00Z') }), // 31/03 em São Paulo
      op({ status: 'GANHA', fechadaEm: new Date('2027-02-10T12:00:00Z') }),
      op({ status: 'GANHA', fechadaEm: null }),
    ];
    expect(volumeAtual(os, '2027-03')).toEqual({ prospects: 0, reunioes: 0, propostas: 0, ganhasNoMes: 1 });
  });

  it('RN-17: lacuna de fechamentos nunca é negativa', () => {
    expect(lacunaFechamentos(4, 1)).toBe(3);
    expect(lacunaFechamentos(4, 6)).toBe(0);
  });
});

describe('@etapa1 taxasHistoricas', () => {
  it('AC-1.3-e: menos de 10 oportunidades usa o padrão do livro', () => {
    const hist = varias(9, 'PROPOSTA', 'a');
    // linhas repetidas da mesma oportunidade não aumentam a base
    hist.push(linha('a0', 'NEGOCIACAO'));
    expect(taxasHistoricas(hist, HOJE)).toEqual({ ...PADRAO, fonte: 'padrao_livro' });
    expect(taxasHistoricas([], HOJE)).toEqual({ ...PADRAO, fonte: 'padrao_livro' });
  });

  it('AC-1.3-e: 20 oportunidades, 10 em Proposta, 5 ganhas', () => {
    const hist = [...varias(10, 'PROPOSTA', 'p'), ...varias(10, 'REUNIAO', 'r')];
    for (let i = 0; i < 5; i++) hist.push(linha(`p${i}`, null, 'GANHA', 1));
    expect(taxasHistoricas(hist, HOJE)).toEqual({
      taxaPropostaVenda: 50,
      taxaReuniaoProposta: 50,
      taxaProspectReuniao: 100,
      fonte: 'historico',
    });
  });

  it('pulo, volta de fase e ganho direto contam as fases anteriores', () => {
    const hist = [
      ...varias(7, 'PROSPECCAO', 'x'),
      linha('pulo', 'NEGOCIACAO'),
      linha('volta', 'PROSPECCAO', null, 5, 'PROPOSTA'),
      linha('direto', null, 'GANHA'),
    ];
    expect(taxasHistoricas(hist, HOJE)).toEqual({
      taxaPropostaVenda: 33, // 1 de 3
      taxaReuniaoProposta: 100,
      taxaProspectReuniao: 30,
      fonte: 'historico',
    });
  });

  it('ganha reaberta não conta, mesmo com as linhas fora de ordem; 0% vira 1%', () => {
    const hist = [
      linha('p0', null, 'ABERTA', 1),
      ...varias(10, 'PROPOSTA', 'p'),
      linha('p0', null, 'GANHA', 2),
    ];
    expect(taxasHistoricas(hist, HOJE).taxaPropostaVenda).toBe(1);
  });

  it('sem ninguém na fase de origem, aquela taxa fica no padrão', () => {
    expect(taxasHistoricas(varias(10, 'PROSPECCAO', 'x'), HOJE)).toEqual({
      taxaPropostaVenda: 25,
      taxaReuniaoProposta: 50,
      taxaProspectReuniao: 1,
      fonte: 'historico',
    });
  });

  it('considera só a janela de 180 dias até hoje', () => {
    expect(taxasHistoricas(varias(10, 'REUNIAO', 'l', 180), HOJE).fonte).toBe('historico');
    const fora = [...varias(10, 'REUNIAO', 'v', 181), ...varias(10, 'REUNIAO', 'f', -1)];
    expect(taxasHistoricas(fora, HOJE).fonte).toBe('padrao_livro');
  });
});
