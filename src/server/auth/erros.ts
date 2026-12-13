/** Erros de autenticação no formato do contrato (SPEC §6.4). */
import { ERROS, type CodigoErro, type ErroApi } from '../../contracts/api';

const MENSAGENS = {
  NAO_AUTENTICADO: 'Faça login para continuar.',
  NAO_ENCONTRADO: 'Recurso não encontrado.',
} as const;

export type CodigoErroAuth = keyof typeof MENSAGENS;

export class ErroAuth extends Error {
  constructor(
    readonly codigo: CodigoErroAuth,
    message: string = MENSAGENS[codigo],
  ) {
    super(message);
    this.name = 'ErroAuth';
  }
}

export function corpoErro(code: CodigoErro, message: string): ErroApi {
  return { error: { code, message } };
}

export function respostaErro(code: CodigoErro, message: string): Response {
  return Response.json(corpoErro(code, message), { status: ERROS[code] });
}

/** Resposta para um `ErroAuth`; `null` para qualquer outro erro (quem chamou decide). */
export function respostaDeErroAuth(erro: unknown): Response | null {
  return erro instanceof ErroAuth ? respostaErro(erro.codigo, erro.message) : null;
}

/** Envolve um route handler: `ErroAuth` vira resposta 401/404; os demais erros seguem adiante. */
export function comErrosDeAuth<A extends unknown[]>(
  handler: (...args: A) => Response | Promise<Response>,
): (...args: A) => Promise<Response> {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (erro) {
      const resposta = respostaDeErroAuth(erro);
      if (resposta) return resposta;
      throw erro;
    }
  };
}
