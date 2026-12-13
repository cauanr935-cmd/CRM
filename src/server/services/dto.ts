/** Registros do repositório para os DTOs do contrato. Os cálculos vêm de `src/domain`. */
import 'server-only';
import type { AlertaDTO, OportunidadeDTO } from '../../contracts/api';
import { ponderadoDe } from '../../domain/calculos';
import { probabilidadeDe } from '../../domain/fases';
import { alertas } from '../../domain/saude';
import type { OportunidadeCalc } from '../../domain/tipos';
import { paraCalc, type OportunidadeRegistro } from '../repositories/oportunidades';
import { prazoDaAcao } from './relogio';

/** `paraCalc` com a próxima ação sem hora valendo até o fim do dia. */
export function paraCalcNoPrazo(o: OportunidadeRegistro): OportunidadeCalc {
  return { ...paraCalc(o), proximaAcaoEm: o.proximaAcaoEm && prazoDaAcao(o.proximaAcaoEm) };
}

/** Alertas do domínio, com título e empresa nos que são de uma oportunidade. */
export function alertasDTO(
  registros: OportunidadeRegistro[],
  agora: Date,
  coberturaPct: number | null,
): AlertaDTO[] {
  const porId = new Map(registros.map((o) => [o.id, o]));
  return alertas(registros.map(paraCalcNoPrazo), agora, coberturaPct).map((alerta) => {
    const o = alerta.oportunidadeId === undefined ? undefined : porId.get(alerta.oportunidadeId);
    return o ? { ...alerta, oportunidadeTitulo: o.titulo, empresaNome: o.empresaNome } : alerta;
  });
}

const iso = (d: Date | null) => d?.toISOString() ?? null;

export function oportunidadesDTO(registros: OportunidadeRegistro[], agora: Date): OportunidadeDTO[] {
  // Os alertas de funil e de meta não têm `oportunidadeId` e ficam fora daqui.
  const porOportunidade = Map.groupBy(alertasDTO(registros, agora, null), (a) => a.oportunidadeId);
  return registros.map((o) => ({
    ...o,
    probabilidade: probabilidadeDe(o.fase),
    ponderadoCentavos: ponderadoDe(paraCalc(o)),
    proximaAcaoEm: iso(o.proximaAcaoEm),
    fechadaEm: iso(o.fechadaEm),
    ultimaInteracaoEm: o.ultimaInteracaoEm.toISOString(),
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    alertas: porOportunidade.get(o.id) ?? [],
  }));
}

export function oportunidadeDTO(registro: OportunidadeRegistro, agora: Date): OportunidadeDTO {
  return oportunidadesDTO([registro], agora)[0];
}
