import { idParamsSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { validar } from '@/server/services/http';
import { reabrirOportunidade } from '@/server/services/oportunidades';

type Contexto = { params: Promise<{ id: string }> };

/** Sem corpo: o que vier é ignorado. */
export const POST = comErros(async (_request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  return Response.json(await reabrirOportunidade(usuario, id));
});
