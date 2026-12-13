/**
 * Empresas (RN-31): todos leem; só o criador ou um gestor edita e exclui.
 * Também define o erro e o escopo de edição usados pelos demais repositórios de cadastro.
 */
import 'server-only';
import {
  empresasQuerySchema,
  type CodigoErro,
  type EmpresaCriar,
  type EmpresaDTO,
  type EmpresaEditar,
  type EmpresasQuery,
  type EmpresasResposta,
} from '../../contracts/api';
import { Prisma, type Empresa } from '../../generated/prisma/client';
import type { UsuarioSessao } from '../auth/tipos';
import { db } from '../db';

/** Quem está pedindo. Vem da sessão (`requireUser()`), nunca do corpo da requisição. */
export type Ator = Pick<UsuarioSessao, 'id' | 'role'>;

const MENSAGENS = {
  VALIDACAO: 'Dados inválidos.',
  NAO_ENCONTRADO: 'Recurso não encontrado.',
  EMPRESA_COM_OPORTUNIDADES: 'A empresa tem oportunidades e não pode ser excluída.',
} as const satisfies Partial<Record<CodigoErro, string>>;

export type CodigoErroRepositorio = keyof typeof MENSAGENS;

/** Erro com um código do contrato; o status HTTP está em `ERROS[codigo]`. */
export class ErroRepositorio extends Error {
  constructor(
    readonly codigo: CodigoErroRepositorio,
    message: string = MENSAGENS[codigo],
  ) {
    super(message);
    this.name = 'ErroRepositorio';
  }
}

/** Converte o "registro não encontrado" do Prisma (inexistente ou fora do escopo) em 404 (RN-33). */
export async function ouNaoEncontrado<T>(operacao: PromiseLike<T>): Promise<T> {
  try {
    return await operacao;
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2025') {
      throw new ErroRepositorio('NAO_ENCONTRADO');
    }
    throw erro;
  }
}

/** Filtro das empresas que o ator pode alterar. */
export function empresasEditaveis(ator: Ator): { criadoPorId?: string } {
  return ator.role === 'GESTOR' ? {} : { criadoPorId: ator.id };
}

/** Forma usada na busca: sem acentos e em minúsculas. */
export function normalizarBusca(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function paraDTO(e: Empresa): EmpresaDTO {
  return {
    id: e.id,
    nome: e.nome,
    segmento: e.segmento,
    site: e.site,
    criadoPorId: e.criadoPorId,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

const ORDEM: Prisma.EmpresaOrderByWithRelationInput[] = [{ nome: 'asc' }, { id: 'asc' }];

export async function listarEmpresas(query: EmpresasQuery = {}): Promise<EmpresasResposta> {
  const { q, page, pageSize } = empresasQuerySchema.parse(query);
  const inicio = (page - 1) * pageSize;

  if (!q) {
    const [itens, total] = await db.$transaction([
      db.empresa.findMany({ orderBy: ORDEM, skip: inicio, take: pageSize }),
      db.empresa.count(),
    ]);
    return { itens: itens.map(paraDTO), page, pageSize, total };
  }

  // O banco não ignora acentos sem extensão ou migração: o filtro é feito aqui, só com id e nome.
  const termo = normalizarBusca(q);
  const nomes = await db.empresa.findMany({ select: { id: true, nome: true }, orderBy: ORDEM });
  const ids = nomes.filter((e) => normalizarBusca(e.nome).includes(termo)).map((e) => e.id);
  const itens = await db.empresa.findMany({
    where: { id: { in: ids.slice(inicio, inicio + pageSize) } },
    orderBy: ORDEM,
  });
  return { itens: itens.map(paraDTO), page, pageSize, total: ids.length };
}

/** Só os dados da empresa; oportunidades e totais do detalhe ficam com quem cuida do escopo delas. */
export async function obterEmpresa(id: string): Promise<EmpresaDTO> {
  return paraDTO(await ouNaoEncontrado(db.empresa.findUniqueOrThrow({ where: { id } })));
}

export async function criarEmpresa(ator: Ator, dados: EmpresaCriar): Promise<EmpresaDTO> {
  const { nome, segmento, site } = dados;
  return paraDTO(await db.empresa.create({ data: { nome, segmento, site, criadoPorId: ator.id } }));
}

export async function editarEmpresa(ator: Ator, id: string, dados: EmpresaEditar): Promise<EmpresaDTO> {
  const { nome, segmento, site } = dados;
  return paraDTO(
    await ouNaoEncontrado(
      db.empresa.update({
        where: { id, ...empresasEditaveis(ator) },
        data: { nome, segmento, site },
      }),
    ),
  );
}

/**
 * Recusa se houver qualquer oportunidade, inclusive as excluídas logicamente. Os contatos são
 * apagados junto, e as indicações feitas por ela em outras oportunidades ficam vazias.
 */
export async function excluirEmpresa(ator: Ator, id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    // FOR UPDATE impede que um contato ou oportunidade seja criado entre a contagem e o DELETE.
    const travada = await tx.$queryRaw<Array<{ criadoPorId: string }>>`
      SELECT "criadoPorId" FROM "Empresa" WHERE id = ${id} FOR UPDATE`;
    const criador = travada[0]?.criadoPorId;
    if (criador === undefined || (ator.role !== 'GESTOR' && criador !== ator.id)) {
      throw new ErroRepositorio('NAO_ENCONTRADO');
    }
    if ((await tx.oportunidade.count({ where: { empresaId: id } })) > 0) {
      throw new ErroRepositorio('EMPRESA_COM_OPORTUNIDADES');
    }
    await tx.oportunidade.updateMany({
      where: { indicadaPorEmpresaId: id },
      data: { indicadaPorEmpresaId: null },
    });
    await tx.contato.deleteMany({ where: { empresaId: id } });
    await tx.empresa.delete({ where: { id } });
  });
}
