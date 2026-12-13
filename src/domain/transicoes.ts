import type { Fase } from './fases';
import type { Result } from './tipos';

export function validarMudancaFase(_de: Fase, _para: Fase): { ok: true; pulouFases: boolean } {
  throw new Error('NOT_IMPLEMENTED');
}
export function validarGanho(_input: unknown): Result {
  throw new Error('NOT_IMPLEMENTED');
}
export function validarPerda(_input: unknown): Result {
  throw new Error('NOT_IMPLEMENTED');
}
