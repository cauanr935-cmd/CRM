/** GET /api/acoes-hoje (SPEC §6.4, RN-24). */
import { acoesHojeQuerySchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerQuery } from '@/server/services/http';
import { listarAcoesHoje } from '@/server/services/oportunidades';

export const GET = comErros(async (request: Request) => {
  const usuario = await requireUser();
  return Response.json(await listarAcoesHoje(usuario, lerQuery(request, acoesHojeQuerySchema)));
});
