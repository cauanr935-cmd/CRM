/** GET/POST /api/oportunidades/:id/atividades (SPEC §6.4, RN-27). */
import { atividadeCriarSchema, idParamsSchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerCorpo, validar } from '@/server/services/http';
import { criarAtividade, listarAtividades } from '@/server/services/oportunidades';

type Contexto = { params: Promise<{ id: string }> };

export const GET = comErros(async (_request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  return Response.json(await listarAtividades(usuario, id));
});

export const POST = comErros(async (request: Request, { params }: Contexto) => {
  const usuario = await requireUser();
  const { id } = validar(idParamsSchema, await params);
  const dados = await lerCorpo(request, atividadeCriarSchema);
  return Response.json(await criarAtividade(usuario, id, dados), { status: 201 });
});
