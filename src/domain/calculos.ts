import { probabilidadeDe } from './fases';
import { somarCentavos } from './money';
import type { OportunidadeCalc } from './tipos';

export * from './calculos.distrib';

/** RN-08: aritmética inteira, meio para cima. */
export function ponderadoDe(o: OportunidadeCalc): number {
  // Separa as centenas para o produto nunca passar de MAX_SAFE_INTEGER.
  const pct = probabilidadeDe(o.fase);
  const resto = o.valorCentavos % 100;
  const parcial = resto * pct + 50;
  return ((o.valorCentavos - resto) / 100) * pct + (parcial - (parcial % 100)) / 100;
}
/** RN-03, RN-09, RN-10: só ABERTA entra; diferença em % com 2 casas (0 se o bruto for 0). */
export function resumoPipeline(os: OportunidadeCalc[]): {
  brutoCentavos: number;
  ponderadoCentavos: number;
  diferencaPct: number;
  qtdAbertas: number;
} {
  const abertas = os.filter((o) => o.status === 'ABERTA');
  const brutoCentavos = somarCentavos(abertas.map((o) => o.valorCentavos));
  const ponderadoCentavos = somarCentavos(abertas.map(ponderadoDe));
  const diferencaPct =
    brutoCentavos === 0 ? 0 : Math.round(((brutoCentavos - ponderadoCentavos) * 10000) / brutoCentavos) / 100;
  return { brutoCentavos, ponderadoCentavos, diferencaPct, qtdAbertas: abertas.length };
}
