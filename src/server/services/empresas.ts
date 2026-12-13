/** Empresas (RN-31): leitura compartilhada; edição e exclusão pelo criador ou gestor. */
import 'server-only';
import type {
  EmpresaCriar,
  EmpresaDetalheDTO,
  EmpresaDTO,
  EmpresaEditar,
  EmpresasQuery,
  EmpresasResposta,
} from '../../contracts/api';
import { resumoPipeline } from '../../domain/calculos';
import * as repo from '../repositories/empresas';
import { listarOportunidades, paraCalc } from '../repositories/oportunidades';
import { oportunidadesDTO } from './dto';
import { ctxDe, type Ator } from './escopo';
import { agoraDoSistema } from './relogio';

export function listarEmpresas(query: EmpresasQuery = {}): Promise<EmpresasResposta> {
  return repo.listarEmpresas(query);
}

/** As oportunidades e os totais são os do escopo de quem pede. */
export async function obterEmpresaDetalhe(
  ator: Ator,
  id: string,
  agora: Date = agoraDoSistema(),
): Promise<EmpresaDetalheDTO> {
  const empresa = await repo.obterEmpresa(id);
  const registros = await listarOportunidades(ctxDe(ator), { empresaId: id });
  return {
    ...empresa,
    oportunidades: oportunidadesDTO(registros, agora),
    totais: resumoPipeline(registros.map(paraCalc)),
  };
}

export function criarEmpresa(ator: Ator, dados: EmpresaCriar): Promise<EmpresaDTO> {
  return repo.criarEmpresa(ator, dados);
}

export function editarEmpresa(ator: Ator, id: string, dados: EmpresaEditar): Promise<EmpresaDTO> {
  return repo.editarEmpresa(ator, id, dados);
}

export function excluirEmpresa(ator: Ator, id: string): Promise<void> {
  return repo.excluirEmpresa(ator, id);
}
