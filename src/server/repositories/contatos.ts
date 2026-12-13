/**
 * Contatos (RN-31, PEND-003): todos leem; criar, editar e excluir só o criador da empresa ou um
 * gestor. Para os demais a resposta é a mesma de um recurso inexistente.
 */
import 'server-only';
import type { ContatoCriar, ContatoDTO, ContatoEditar } from '../../contracts/api';
import type { Contato } from '../../generated/prisma/client';
import { db } from '../db';
import { empresasEditaveis, ErroRepositorio, ouNaoEncontrado, type Ator } from './empresas';

function paraDTO(c: Contato): ContatoDTO {
  return {
    id: c.id,
    empresaId: c.empresaId,
    nome: c.nome,
    cargo: c.cargo,
    email: c.email,
    telefone: c.telefone,
    papel: c.papel,
    createdAt: c.createdAt.toISOString(),
  };
}

export async function listarContatos(empresaId: string): Promise<ContatoDTO[]> {
  const empresa = await db.empresa.findUnique({
    where: { id: empresaId },
    select: { contatos: { orderBy: [{ nome: 'asc' }, { id: 'asc' }] } },
  });
  if (!empresa) throw new ErroRepositorio('NAO_ENCONTRADO');
  return empresa.contatos.map(paraDTO);
}

export async function criarContato(
  ator: Ator,
  empresaId: string,
  dados: ContatoCriar,
): Promise<ContatoDTO> {
  const { nome, cargo, email, telefone, papel } = dados;
  return paraDTO(
    await ouNaoEncontrado(
      db.contato.create({
        data: {
          nome,
          cargo,
          email,
          telefone,
          papel,
          empresa: { connect: { id: empresaId, ...empresasEditaveis(ator) } },
        },
      }),
    ),
  );
}

export async function editarContato(ator: Ator, id: string, dados: ContatoEditar): Promise<ContatoDTO> {
  const { nome, cargo, email, telefone, papel } = dados;
  return paraDTO(
    await ouNaoEncontrado(
      db.contato.update({
        where: { id, empresa: empresasEditaveis(ator) },
        data: { nome, cargo, email, telefone, papel },
      }),
    ),
  );
}

export async function excluirContato(ator: Ator, id: string): Promise<void> {
  await ouNaoEncontrado(db.contato.delete({ where: { id, empresa: empresasEditaveis(ator) } }));
}
