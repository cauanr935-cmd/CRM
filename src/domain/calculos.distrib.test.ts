import { describe, expect, it } from 'vitest';
import livro from '../../fixtures/livro-cap2.json';
import { forecastDoMes, porFase, porMes, realizadoDoMes } from './calculos';
import { FASES, type Fase } from './fases';
import type { OportunidadeCalc } from './tipos';

const HOJE = new Date('2027-03-15T12:00:00-03:00');

const op = (extra: Partial<OportunidadeCalc> = {}): OportunidadeCalc => ({
  id: 'o',
  valorCentavos: 1000,
  fase: 'NEGOCIACAO',
  status: 'ABERTA',
  mesExpectativa: '2027-03',
  ultimaInteracaoEm: HOJE,
  ownerId: 'u',
  ...extra,
});

const ganha = (fechadaEm: string, valor: number) =>
  op({ status: 'GANHA', fechadaEm: new Date(fechadaEm), valorFechadoCentavos: valor });

const dataset = livro.oportunidades.map((o) => op({ valorCentavos: o.valorCentavos, fase: o.fase as Fase }));

const fechadas = [ganha('2027-03-10T12:00:00-03:00', 999), op({ status: 'PERDIDA', valorCentavos: 999 })];

describe('@etapa1 distribuições, realizado e forecast', () => {
  it('AC-1.2-a porFase do livro', () => {
    const linhas = porFase(dataset);
    expect(linhas.map((l) => l.fase)).toEqual(FASES.map((f) => f.fase));
    expect(linhas.map((l) => l.qtd)).toEqual([1, 1, 0, 2, 1, 1]);
    expect(linhas.map((l) => l.brutoCentavos)).toEqual([5000000, 8000000, 0, 21000000, 20000000, 10000000]);
    expect(linhas.map((l) => l.ponderadoCentavos)).toEqual([0, 800000, 0, 10500000, 15000000, 9000000]);
  });

  it('AC-1.2-b pctDoBruto soma 100, mesmo com seis partes iguais', () => {
    for (const os of [dataset, FASES.map((f) => op({ fase: f.fase }))]) {
      const soma = porFase(os).reduce((s, l) => s + l.pctDoBruto, 0);
      expect(soma).toBeGreaterThanOrEqual(99.99);
      expect(soma).toBeLessThanOrEqual(100.01);
    }
  });

  it('porFase sem bruto não divide por zero', () => {
    expect(porFase([]).map((l) => l.pctDoBruto)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('RN-03 porFase e porMes ignoram GANHA e PERDIDA', () => {
    expect(porFase([...dataset, ...fechadas])).toEqual(porFase(dataset));
    expect(porMes([...dataset, ...fechadas], HOJE)).toEqual(porMes(dataset, HOJE));
  });

  it('AC-1.2-c porMes ordena e marca atrasado', () => {
    const os = [
      op({ mesExpectativa: '2027-04' }),
      op({ mesExpectativa: '2027-03' }),
      op({ mesExpectativa: '2027-02' }),
      op({ mesExpectativa: '2027-03' }),
    ];
    expect(porMes(os, HOJE)).toEqual([
      { mes: '2027-02', qtd: 1, brutoCentavos: 1000, ponderadoCentavos: 500, atrasado: true },
      { mes: '2027-03', qtd: 2, brutoCentavos: 2000, ponderadoCentavos: 1000, atrasado: false },
      { mes: '2027-04', qtd: 1, brutoCentavos: 1000, ponderadoCentavos: 500, atrasado: false },
    ]);
    expect(porMes([], HOJE)).toEqual([]);
  });

  it('AC-1.2-d realizado usa o mês em America/Sao_Paulo', () => {
    const os = [ganha('2027-03-31T23:30:00-03:00', 700)];
    expect(realizadoDoMes(os, '2027-03')).toBe(700);
    expect(realizadoDoMes(os, '2027-04')).toBe(0);
  });

  it('realizado só soma GANHA com data e valor de fechamento', () => {
    const os = [
      op({ fechadaEm: HOJE, valorFechadoCentavos: 5 }),
      op({ status: 'GANHA', valorFechadoCentavos: 5 }),
      op({ status: 'GANHA', fechadaEm: HOJE }),
    ];
    expect(realizadoDoMes(os, '2027-03')).toBe(0);
  });

  it('AC-1.2-e forecast e cobertura', () => {
    const os = [
      ganha('2027-03-10T12:00:00-03:00', 1000000),
      op({ valorCentavos: 4000000 }),
      op({ valorCentavos: 4000000, mesExpectativa: '2027-04' }),
    ];
    expect(forecastDoMes(os, '2027-03', 6000000)).toEqual({
      realizadoCentavos: 1000000,
      ponderadoMesCentavos: 2000000,
      forecastCentavos: 3000000,
      coberturaPct: 50,
    });
    expect(forecastDoMes(os, '2027-03', null).coberturaPct).toBeNull();
    expect(forecastDoMes(os, '2027-03', 0).coberturaPct).toBeNull();
    expect(forecastDoMes(os, '2027-03', 9000000).coberturaPct).toBe(33.33);
  });
});
