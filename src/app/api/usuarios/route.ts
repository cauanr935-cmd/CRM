import { requireUser } from '@/server/auth';
import { comErros } from '@/server/services/erros';
import { listarUsuarios } from '@/server/services/usuarios';

/** Só o gestor; o serviço devolve 404 para o vendedor (RN-33). */
export const GET = comErros(async () => Response.json(await listarUsuarios(await requireUser())));
