/** GET /api/dashboard (SPEC §6.4): indicadores do funil no escopo de quem pede. */
import { dashboardQuerySchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { obterDashboard } from '@/server/services/dashboard';
import { comErros } from '@/server/services/erros';
import { lerQuery } from '@/server/services/http';

export const GET = comErros(async (request: Request) => {
  const ator = await requireUser();
  return Response.json(await obterDashboard(ator, lerQuery(request, dashboardQuerySchema)));
});
