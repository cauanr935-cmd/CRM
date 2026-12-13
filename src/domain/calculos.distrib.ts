import { ponderadoDe } from './calculos';
import { mesDe } from './datas';
import { FASES, type Fase } from './fases';
import { somarCentavos } from './money';
import type { OportunidadeCalc } from './tipos';

/** RN-03: só abertas entram nas distribuições e no ponderado. */
const abertas = (os: OportunidadeCalc[]) => os.filter((o) => o.status === 'ABERTA');

function somar(os: OportunidadeCalc[]) {
  return {
    qtd: os.length,
    brutoCentavos: somarCentavos(os.map((o) => o.valorCentavos)),
    ponderadoCentavos: somarCentavos(os.map(ponderadoDe)),
  };
}

/** RN-11: as 6 fases, inclusive as vazias. `pctDoBruto` vai sem arredondar, para a soma fechar em 100. */
export function porFase(
  os: OportunidadeCalc[],
): Array<{ fase: Fase; qtd: number; brutoCentavos: number; ponderadoCentavos: number; pctDoBruto: number }> {
  const lista = abertas(os);
  const total = somar(lista).brutoCentavos;
  return FASES.map(({ fase }) => {
    const soma = somar(lista.filter((o) => o.fase === fase));
    return { fase, ...soma, pctDoBruto: total === 0 ? 0 : (soma.brutoCentavos * 100) / total };
  });
}

/** RN-12: por `mesExpectativa`, do mais antigo ao mais novo; mês anterior ao de `hoje` é atrasado. */
export function porMes(
  os: OportunidadeCalc[],
  hoje: Date,
): Array<{ mes: string; qtd: number; brutoCentavos: number; ponderadoCentavos: number; atrasado: boolean }> {
  const lista = abertas(os);
  const atual = mesDe(hoje);
  const meses = [...new Set(lista.map((o) => o.mesExpectativa))].sort();
  return meses.map((mes) => ({
    mes,
    ...somar(lista.filter((o) => o.mesExpectativa === mes)),
    atrasado: mes < atual,
  }));
}

/** RN-13: `valorFechadoCentavos` das ganhas cujo `fechadaEm` cai no mês, no fuso do projeto. */
export function realizadoDoMes(os: OportunidadeCalc[], mes: string): number {
  const ganhas = os.filter((o) => o.status === 'GANHA' && o.fechadaEm && mesDe(o.fechadaEm) === mes);
  return somarCentavos(ganhas.map((o) => o.valorFechadoCentavos ?? 0));
}

/** RN-14: cobertura com 2 casas; `null` sem meta (ou meta zero). */
export function forecastDoMes(
  os: OportunidadeCalc[],
  mes: string,
  metaCentavos: number | null,
): { realizadoCentavos: number; ponderadoMesCentavos: number; forecastCentavos: number; coberturaPct: number | null } {
  const realizadoCentavos = realizadoDoMes(os, mes);
  const ponderadoMesCentavos = somar(abertas(os).filter((o) => o.mesExpectativa === mes)).ponderadoCentavos;
  const forecastCentavos = somarCentavos([realizadoCentavos, ponderadoMesCentavos]);
  const coberturaPct = metaCentavos ? Math.round((forecastCentavos * 10000) / metaCentavos) / 100 : null;
  return { realizadoCentavos, ponderadoMesCentavos, forecastCentavos, coberturaPct };
}
