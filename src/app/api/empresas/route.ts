import { empresaCriarSchema, empresasQuerySchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { criarEmpresa, listarEmpresas } from '@/server/services/empresas';
import { comErros } from '@/server/services/erros';
import { lerCorpo, lerQuery } from '@/server/services/http';

export const GET = comErros(async (request: Request) => {
  await requireUser();
  return Response.json(await listarEmpresas(lerQuery(request, empresasQuerySchema)));
});

export const POST = comErros(async (request: Request) => {
  const usuario = await requireUser();
  const dados = await lerCorpo(request, empresaCriarSchema);
  return Response.json(await criarEmpresa(usuario, dados), { status: 201 });
});
