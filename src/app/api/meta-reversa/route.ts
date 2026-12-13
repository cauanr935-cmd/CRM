import { entradaMetaReversaSchema, metaReversaQuerySchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerCorpo, lerQuery } from '@/server/services/http';
import { simularMetaReversa } from '@/server/services/metaReversa';

export const POST = comErros(async (request: Request) => {
  const usuario = await requireUser();
  const query = lerQuery(request, metaReversaQuerySchema);
  const entrada = await lerCorpo(request, entradaMetaReversaSchema);
  return Response.json(await simularMetaReversa(usuario, entrada, query));
});
