import { contatoEditarSchema, idParamsSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { editarContato, excluirContato } from '@/server/services/contatos';
import { comErros } from '@/server/services/erros';
import { lerCorpo, validar } from '@/server/services/http';

type Contexto = { params: Promise<{ id: string }> };

export const PATCH = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  const dados = await lerCorpo(request, contatoEditarSchema);
  return Response.json(await editarContato(usuario, id, dados));
});

export const DELETE = comErros(async (_request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  await excluirContato(usuario, id);
  return new Response(null, { status: 204 });
});
