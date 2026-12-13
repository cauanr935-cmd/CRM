import { probabilidadeDe, type Fase } from './fases';
import type { OportunidadeCalc } from './tipos';

/** RN-08: aritmética inteira, meio para cima. */
export function ponderadoDe(o: OportunidadeCalc): number {
  const produto = o.valorCentavos * probabilidadeDe(o.fase) + 50;
  return (produto - (produto % 100)) / 100;
}
export function resumoPipeline(_os: OportunidadeCalc[]): {
  brutoCentavos: number;
  ponderadoCentavos: number;
  diferencaPct: number;
  qtdAbertas: number;
} {
  throw new Error('NOT_IMPLEMENTED');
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
