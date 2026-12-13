import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { listarFases } from '@/server/services/fases';

export const GET = comErros(async () => {
  await requireUser();
  return Response.json(listarFases());
});
