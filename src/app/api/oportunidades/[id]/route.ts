import { idParamsSchema, oportunidadeEditarSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerCorpo, validar } from '@/server/services/http';
import { editarOportunidade, excluirOportunidade, obterOportunidade } from '@/server/services/oportunidades';

type Contexto = { params: Promise<{ id: string }> };

export const GET = comErros(async (_request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  return Response.json(await obterOportunidade(usuario, id));
});

export const PATCH = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  const dados = await lerCorpo(request, oportunidadeEditarSchema);
  return Response.json(await editarOportunidade(usuario, id, dados));
});

export const DELETE = comErros(async (_request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  await excluirOportunidade(usuario, id);
  return new Response(null, { status: 204 });
});
