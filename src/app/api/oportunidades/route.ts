import { oportunidadeCriarSchema, oportunidadesQuerySchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerCorpo, lerQuery } from '@/server/services/http';
import { criarOportunidade, listarOportunidades } from '@/server/services/oportunidades';

export const GET = comErros(async (request: Request) => {
  const usuario = await requireUser();
  return Response.json(await listarOportunidades(usuario, lerQuery(request, oportunidadesQuerySchema)));
});

export const POST = comErros(async (request: Request) => {
  const usuario = await requireUser();
  const dados = await lerCorpo(request, oportunidadeCriarSchema);
  return Response.json(await criarOportunidade(usuario, dados), { status: 201 });
});
