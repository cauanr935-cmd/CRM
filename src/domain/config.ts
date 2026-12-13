/** Limites de saúde do funil (RN-20 a RN-26) e padrões da meta reversa (RN-15, RN-18). */
export const SAUDE = {
  concentracaoMinAbertas: 4,
  concentracaoPct: 50,
  diasParada: 14,
  coberturaMinimaPct: 100,
} as const;

export const TAXAS_PADRAO = {
  taxaPropostaVenda: 25,
  taxaReuniaoProposta: 50,
  taxaProspectReuniao: 30,
} as const;

export const HISTORICO = { janelaDias: 180, minimoOportunidades: 10 } as const;

export const FUSO = 'America/Sao_Paulo';
