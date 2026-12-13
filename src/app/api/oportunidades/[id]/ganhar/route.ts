import { ganharSchema, idParamsSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerCorpo, validar } from '@/server/services/http';
import { ganharOportunidade } from '@/server/services/oportunidades';

type Contexto = { params: Promise<{ id: string }> };

/** Corpo vazio vale como `{}`: os dois campos são opcionais (RN-04). */
export const POST = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  const vazio = !(await request.clone().text()).trim();
  const dados = vazio ? {} : await lerCorpo(request, ganharSchema);
  return Response.json(await ganharOportunidade(usuario, id, dados));
});
