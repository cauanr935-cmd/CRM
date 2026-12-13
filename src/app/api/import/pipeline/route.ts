/** POST /api/import/pipeline (SPEC §6.4 e §6.5): importa o CSV enviado no campo `arquivo`. */
import { requireUser } from '@/server/auth';
import { lerRegistrosDoUpload } from '@/server/csv/upload';
import { comErros } from '@/server/services/erros';
import { importarPipeline } from '@/server/services/importExport';

export const POST = comErros(async (request: Request) => {
  const ator = await requireUser();
  return Response.json(await importarPipeline(ator, await lerRegistrosDoUpload(request)));
});
