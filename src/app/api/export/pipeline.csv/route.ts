/** GET /api/export/pipeline.csv (SPEC §6.4 e §6.5): o pipeline no escopo de quem pede. */
import { exportarQuerySchema } from '@/contracts/api';
import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { lerQuery } from '@/server/services/http';
import { exportarPipeline } from '@/server/services/importExport';

export const GET = comErros(async (request: Request) => {
  const ator = await requireUser();
  const csv = await exportarPipeline(ator, lerQuery(request, exportarQuerySchema));
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="pipeline.csv"',
      'Cache-Control': 'no-store',
    },
  });
});
