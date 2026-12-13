import { probabilidadeDe } from './fases';
import type { OportunidadeCalc } from './tipos';

export * from './calculos.distrib';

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
