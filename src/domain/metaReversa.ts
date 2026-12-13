import type { HistoricoCalc, OportunidadeCalc } from './tipos';

export interface EntradaMetaReversa {
  metaCentavos: number;
  ticketMedioCentavos: number;
  taxaPropostaVenda: number;
  taxaReuniaoProposta: number;
  taxaProspectReuniao: number;
}
export function calcularMetaReversa(_e: EntradaMetaReversa): {
  vendas: number;
  propostas: number;
  reunioes: number;
  prospects: number;
} {
  throw new Error('NOT_IMPLEMENTED');
}
export function volumeAtual(
  _os: OportunidadeCalc[],
  _mes: string,
): { prospects: number; reunioes: number; propostas: number; ganhasNoMes: number } {
  throw new Error('NOT_IMPLEMENTED');
}
export function taxasHistoricas(
  _hist: HistoricoCalc[],
  _hoje: Date,
): {
  taxaPropostaVenda: number;
  taxaReuniaoProposta: number;
  taxaProspectReuniao: number;
  fonte: 'historico' | 'padrao_livro';
} {
  throw new Error('NOT_IMPLEMENTED');
}
