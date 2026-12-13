import { metaDefinirSchema, mesParamsSchema, metasQuerySchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerCorpo, lerQuery, validar } from '@/server/services/http';
import { definirMeta, listarMetas } from '@/server/services/metas';

type Contexto = { params: Promise<{ mes: string }> };

export const GET = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { mes } = validar(mesParamsSchema, await params);
  return Response.json(await listarMetas(usuario, mes, lerQuery(request, metasQuerySchema)));
});

export const PUT = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { mes } = validar(mesParamsSchema, await params);
  return Response.json(await definirMeta(usuario, mes, await lerCorpo(request, metaDefinirSchema)));
});
