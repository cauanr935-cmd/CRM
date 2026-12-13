/** Fases do funil (RN-01). */
import 'server-only';
import type { FaseInfoDTO } from '../../contracts/api';
import { FASES } from '../../domain/fases';

export function listarFases(): FaseInfoDTO[] {
  return FASES.map((f) => ({ ...f }));
}
