import { empresaEditarSchema, idParamsSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { editarEmpresa, excluirEmpresa, obterEmpresaDetalhe } from '@/server/services/empresas';
import { comErros } from '@/server/services/erros';
import { lerCorpo, validar } from '@/server/services/http';

type Contexto = { params: Promise<{ id: string }> };

export const GET = comErros(async (_request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  return Response.json(await obterEmpresaDetalhe(usuario, id));
});

export const PATCH = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  const dados = await lerCorpo(request, empresaEditarSchema);
  return Response.json(await editarEmpresa(usuario, id, dados));
});

export const DELETE = comErros(async (_request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  await excluirEmpresa(usuario, id);
  return new Response(null, { status: 204 });
});
