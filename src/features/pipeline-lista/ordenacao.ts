import type { OportunidadeDTO } from '@/contracts/api';
import { ordemDe } from '@/domain/fases';

export type Coluna = 'empresa' | 'valor' | 'fase' | 'mes' | 'probabilidade' | 'ponderado';
export interface Ordem {
  coluna: Coluna;
  desc: boolean;
}

const texto = new Intl.Collator('pt-BR');

const COMPARAR: Record<Coluna, (a: OportunidadeDTO, b: OportunidadeDTO) => number> = {
  empresa: (a, b) => texto.compare(a.empresaNome, b.empresaNome),
  valor: (a, b) => a.valorCentavos - b.valorCentavos,
  fase: (a, b) => ordemDe(a.fase) - ordemDe(b.fase),
  mes: (a, b) => a.mesExpectativa.localeCompare(b.mesExpectativa),
  probabilidade: (a, b) => a.probabilidade - b.probabilidade,
  ponderado: (a, b) => a.ponderadoCentavos - b.ponderadoCentavos,
};

/** Sem `ordem`, fica a ordem da API (mais novas primeiro). Não altera a lista recebida. */
export function ordenar(itens: OportunidadeDTO[], ordem: Ordem | null): OportunidadeDTO[] {
  if (!ordem) return itens;
  const sinal = ordem.desc ? -1 : 1;
  return [...itens].sort((a, b) => sinal * COMPARAR[ordem.coluna](a, b));
}
