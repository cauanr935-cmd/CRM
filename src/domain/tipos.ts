import type { Fase } from './fases';

export type Status = 'ABERTA' | 'GANHA' | 'PERDIDA';

export interface OportunidadeCalc {
  id: string;
  valorCentavos: number;
  fase: Fase;
  status: Status;
  mesExpectativa: string; // "YYYY-MM"
  valorFechadoCentavos?: number | null;
  fechadaEm?: Date | null;
  proximaAcaoEm?: Date | null;
  ultimaInteracaoEm: Date;
  ownerId: string;
}

/** Uma linha do HistoricoFase, usada nas taxas históricas (RN-18). */
export interface HistoricoCalc {
  oportunidadeId: string;
  deFase?: Fase | null;
  paraFase?: Fase | null;
  deStatus?: Status | null;
  paraStatus?: Status | null;
  em: Date;
}

export type Result = { ok: true } | { ok: false; erros: Array<{ campo: string; mensagem: string }> };
