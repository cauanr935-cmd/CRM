import { ApiError, mensagemDeErro } from '@/lib/api-client';

/**
 * Na escrita, a API responde 404 tanto para o que não existe quanto para o que não é seu (RN-33).
 */
export function mensagemDeEscrita(erro: unknown): string {
  return erro instanceof ApiError && erro.code === 'NAO_ENCONTRADO'
    ? 'Este registro não existe mais ou você não tem permissão para alterá-lo.'
    : mensagemDeErro(erro);
}

/** Erros de validação por nome de campo. */
export function errosPorCampo(erro: unknown): Record<string, string> {
  return erro instanceof ApiError ? Object.fromEntries(erro.campos.map((c) => [c.campo, c.mensagem])) : {};
}

/** Campo opcional do formulário: vazio vira `null` (apaga o valor). */
export const opcional = (texto: string): string | null => texto.trim() || null;
