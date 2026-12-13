import { describe, expect, it } from 'vitest';
import { ponderadoDe, resumoPipeline } from './calculos';
import { parseMesPlanilha } from './datas';
import { calcularMetaReversa, ErroValidacaoMetaReversa, taxasHistoricas } from './metaReversa';
import type { HistoricoCalc, OportunidadeCalc } from './tipos';
import { validarGanho } from './transicoes';

const op = (valorCentavos: number, fase: OportunidadeCalc['fase'] = 'REUNIAO'): OportunidadeCalc => ({
  id: 'x', ownerId: 'u', valorCentavos, fase, status: 'ABERTA', mesExpectativa: '2027-03',
  ultimaInteracaoEm: new Date('2027-03-15T12:00:00-03:00'),
});

describe('@etapa1 bordas apontadas na revisão do G1', () => {
  it('RN-08 continua inteiro e exato em valores enormes', () => {
    expect(ponderadoDe(op(9007199254740984))).toBe(900719925474098);
    expect(ponderadoDe(op(9007199254740990, 'FECHAMENTO'))).toBe(8106479329266891);
  });
  it('RN-07 soma que estoura falha em vez de arredondar', () => {
    expect(() => resumoPipeline([op(Number.MAX_SAFE_INTEGER), op(2)])).toThrow();
  });
  it('RN-04 rejeita datas impossíveis', () => {
    for (const fechadaEm of ['2027-04-31T23:00:00-03:00', '2027-03-31T24:00:00-03:00']) {
      expect(validarGanho({ fechadaEm }).ok).toBe(false);
    }
  });
  it('RN-16 estouro vira erro de validação com campo', () => {
    expect(() =>
      calcularMetaReversa({
        metaCentavos: 1e15, ticketMedioCentavos: 1,
        taxaPropostaVenda: 1, taxaReuniaoProposta: 1, taxaProspectReuniao: 1,
      }),
    ).toThrow(ErroValidacaoMetaReversa);
  });
  it('RN-18 considera a fase alcançada antes da janela', () => {
    const hoje = new Date('2027-03-15T12:00:00-03:00');
    const dias = (n: number) => new Date(hoje.getTime() - n * 86_400_000);
    const hist: HistoricoCalc[] = Array.from({ length: 10 }, (_, i) => [
      { oportunidadeId: `o${i}`, paraFase: 'PROPOSTA' as const, em: dias(200) },
      { oportunidadeId: `o${i}`, paraStatus: 'PERDIDA' as const, em: dias(10) },
    ]).flat();
    expect(taxasHistoricas(hist, hoje).taxaProspectReuniao).toBe(100);
  });
  it('mês anterior a 2000 é rejeitado', () => {
    expect(() => parseMesPlanilha('03/0027')).toThrow();
  });
});
