/** Validação da entrada das rotas com os schemas do contrato, com mensagens em pt-BR. */
import 'server-only';
import { z } from 'zod';
import { ErroServico } from './erros';

const emPortugues = z.locales.ptBR().localeError;

/** Lança `ZodError`, que `respostaDeErro` transforma em 400. Serve também para `params`. */
export function validar<S extends z.ZodType>(schema: S, dados: unknown): z.output<S> {
  return schema.parse(dados, { error: emPortugues });
}

export async function lerCorpo<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    throw new ErroServico('VALIDACAO', 'O corpo da requisição não é um JSON válido.');
  }
  return validar(schema, corpo);
}

/** Parâmetro vazio (`?ownerId=`) conta como ausente. */
export function lerQuery<S extends z.ZodType>(request: Request, schema: S): z.output<S> {
  const parametros = [...new URL(request.url).searchParams].filter(([, valor]) => valor !== '');
  return validar(schema, Object.fromEntries(parametros));
}
