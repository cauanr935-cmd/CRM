/** Contatos (RN-31, PEND-003). */
import 'server-only';
import type { ContatoCriar, ContatoDTO, ContatoEditar, ContatosResposta } from '../../contracts/api';
import * as repo from '../repositories/contatos';
import type { Ator } from './escopo';

export async function listarContatos(empresaId: string): Promise<ContatosResposta> {
  return { itens: await repo.listarContatos(empresaId) };
}

export function criarContato(ator: Ator, empresaId: string, dados: ContatoCriar): Promise<ContatoDTO> {
  return repo.criarContato(ator, empresaId, dados);
}

export function editarContato(ator: Ator, id: string, dados: ContatoEditar): Promise<ContatoDTO> {
  return repo.editarContato(ator, id, dados);
}

export function excluirContato(ator: Ator, id: string): Promise<void> {
  return repo.excluirContato(ator, id);
}
