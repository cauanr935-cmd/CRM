/** Metas mensais (RN-31/32). */
import 'server-only';
import type { MetaDefinir, MetaDTO, MetasQuery, MetasResposta } from '../../contracts/api';
import * as repo from '../repositories/metas';
import type { Ator } from './escopo';

export function listarMetas(ator: Ator, mes: string, query: MetasQuery = {}): Promise<MetasResposta> {
  return repo.listarMetas(ator, mes, query.ownerId);
}

export function definirMeta(ator: Ator, mes: string, dados: MetaDefinir): Promise<MetaDTO> {
  return repo.definirMeta(ator, mes, dados);
}
