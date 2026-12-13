import { ApiError } from '@/lib/api-client';
import { dataDeIso } from '@/lib/formatos';

export type Erros = Partial<Record<string, string>>;

/** Próxima ação é uma data sem hora: vale a meia-noite de São Paulo. */
export const isoDaProximaAcao = (dia: string): string => `${dia}T00:00:00-03:00`;

/** Hoje ("AAAA-MM-DD") no fuso de São Paulo. */
export const hoje = (): string => dataDeIso(new Date().toISOString());

/** Erros por campo de uma resposta VALIDACAO; vazio nos demais casos. */
export function errosDaApi(erro: unknown): Erros {
  return erro instanceof ApiError ? Object.fromEntries(erro.campos.map((c) => [c.campo, c.mensagem])) : {};
}
