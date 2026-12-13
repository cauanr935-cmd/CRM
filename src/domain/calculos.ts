import { probabilidadeDe, type Fase } from './fases';
import type { OportunidadeCalc } from './tipos';

/** RN-08: aritmética inteira, meio para cima. */
export function ponderadoDe(o: OportunidadeCalc): number {
  const produto = o.valorCentavos * probabilidadeDe(o.fase) + 50;
  return (produto - (produto % 100)) / 100;
}
/** RN-03, RN-09, RN-10: só ABERTA entra; diferença em % com 2 casas (0 se o bruto for 0). */
export function resumoPipeline(os: OportunidadeCalc[]): {
  brutoCentavos: number;
  ponderadoCentavos: number;
  diferencaPct: number;
  qtdAbertas: number;
} {
  const abertas = os.filter((o) => o.status === 'ABERTA');
  const brutoCentavos = abertas.reduce((soma, o) => soma + o.valorCentavos, 0);
  const ponderadoCentavos = abertas.reduce((soma, o) => soma + ponderadoDe(o), 0);
  const diferencaPct =
    brutoCentavos === 0 ? 0 : Math.round(((brutoCentavos - ponderadoCentavos) * 10000) / brutoCentavos) / 100;
  return { brutoCentavos, ponderadoCentavos, diferencaPct, qtdAbertas: abertas.length };
}
export function porFase(
  _os: OportunidadeCalc[],
): Array<{ fase: Fase; qtd: number; brutoCentavos: number; ponderadoCentavos: number; pctDoBruto: number }> {
  throw new Error('NOT_IMPLEMENTED');
}
export function porMes(
  _os: OportunidadeCalc[],
  _hoje: Date,
): Array<{ mes: string; qtd: number; brutoCentavos: number; ponderadoCentavos: number; atrasado: boolean }> {
  throw new Error('NOT_IMPLEMENTED');
}
export function realizadoDoMes(_os: OportunidadeCalc[], _mes: string): number {
  throw new Error('NOT_IMPLEMENTED');
}
export function forecastDoMes(
  _os: OportunidadeCalc[],
  _mes: string,
  _metaCentavos: number | null,
): { realizadoCentavos: number; ponderadoMesCentavos: number; forecastCentavos: number; coberturaPct: number | null } {
  throw new Error('NOT_IMPLEMENTED');
}
