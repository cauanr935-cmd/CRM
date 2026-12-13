/**
 * Tradutor único de erros para o formato do contrato (SPEC §6.4). Toda rota usa `comErros`.
 */
import 'server-only';
import { ZodError } from 'zod';
import { ERROS, type CodigoErro, type ErroApi } from '../../contracts/api';
import { ErroValidacaoMetaReversa } from '../../domain/metaReversa';
import { ErroAuth } from '../auth/erros';
import { ErroRepositorio as ErroDeCadastro } from '../repositories/empresas';
import { ErroRepositorio as ErroDeOportunidade } from '../repositories/oportunidades';

const MENSAGENS: Record<CodigoErro, string> = {
  VALIDACAO: 'Dados inválidos.',
  ARQUIVO_INVALIDO: 'Arquivo inválido.',
  NAO_AUTENTICADO: 'Faça login para continuar.',
  NAO_ENCONTRADO: 'Recurso não encontrado.',
  CONFLITO: 'A operação conflita com o estado atual.',
  PULO_NAO_CONFIRMADO: 'Pular fases é colher a fruta verde. Confirme para continuar.',
  OPORTUNIDADE_NAO_ABERTA: 'A oportunidade não está aberta.',
  OPORTUNIDADE_JA_ABERTA: 'A oportunidade já está aberta.',
  EMPRESA_COM_OPORTUNIDADES: 'A empresa tem oportunidades e não pode ser excluída.',
  ERRO_INTERNO: 'Erro interno. Tente novamente.',
};

/** Formato de `details` nos erros de validação. `campo` vazio = o corpo inteiro. */
export interface ErroDeCampo {
  campo: string;
  mensagem: string;
}

export class ErroServico extends Error {
  constructor(
    readonly codigo: CodigoErro,
    mensagem: string = MENSAGENS[codigo],
    readonly detalhes?: unknown,
  ) {
    super(mensagem);
    this.name = 'ErroServico';
  }
}

export function naoEncontrado(): ErroServico {
  return new ErroServico('NAO_ENCONTRADO');
}

function resposta(code: CodigoErro, message: string, details?: unknown): Response {
  const corpo: ErroApi = { error: { code, message, ...(details !== undefined && { details }) } };
  return Response.json(corpo, { status: ERROS[code] });
}

export function respostaDeErro(erro: unknown): Response {
  if (erro instanceof ErroServico) return resposta(erro.codigo, erro.message, erro.detalhes);
  if (
    erro instanceof ErroAuth ||
    erro instanceof ErroDeCadastro ||
    erro instanceof ErroDeOportunidade
  ) {
    return resposta(erro.codigo, erro.message);
  }
  if (erro instanceof ZodError) {
    const campos: ErroDeCampo[] = erro.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message }));
    return resposta('VALIDACAO', MENSAGENS.VALIDACAO, campos);
  }
  if (erro instanceof ErroValidacaoMetaReversa) {
    const campos: ErroDeCampo[] = [{ campo: erro.campo, mensagem: erro.message }];
    return resposta('VALIDACAO', erro.message, campos);
  }
  // O detalhe fica só no log do servidor.
  console.error(erro);
  return resposta('ERRO_INTERNO', MENSAGENS.ERRO_INTERNO);
}

/** Envolve um route handler: qualquer erro lançado vira a resposta do contrato. */
export function comErros<A extends unknown[]>(
  handler: (...args: A) => Response | Promise<Response>,
): (...args: A) => Promise<Response> {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (erro) {
      return respostaDeErro(erro);
    }
  };
}
