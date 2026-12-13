import { contatoCriarSchema, idParamsSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { criarContato, listarContatos } from '@/server/services/contatos';
import { comErros } from '@/server/services/erros';
import { lerCorpo, validar } from '@/server/services/http';

type Contexto = { params: Promise<{ id: string }> };

export const GET = comErros(async (_request: Request, { params }: Contexto) => {
  await requireUser();
  const { id } = validar(idParamsSchema, await params);
  return Response.json(await listarContatos(id));
});

export const POST = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  const dados = await lerCorpo(request, contatoCriarSchema);
  return Response.json(await criarContato(usuario, id, dados), { status: 201 });
});
