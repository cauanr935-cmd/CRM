import { idParamsSchema, moverFaseSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerCorpo, validar } from '@/server/services/http';
import { moverFase } from '@/server/services/oportunidades';

type Contexto = { params: Promise<{ id: string }> };

export const POST = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  const dados = await lerCorpo(request, moverFaseSchema);
  return Response.json(await moverFase(usuario, id, dados));
});
