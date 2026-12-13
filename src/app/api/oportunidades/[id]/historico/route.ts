/** GET /api/oportunidades/:id/historico (SPEC §6.4, RN-30). */
import { idParamsSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { validar } from '@/server/services/http';
import { listarHistorico } from '@/server/services/oportunidades';

type Contexto = { params: Promise<{ id: string }> };

export const GET = comErros(async (_request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  return Response.json(await listarHistorico(usuario, id));
});
