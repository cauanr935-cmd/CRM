/** RN-01: única fonte das fases e probabilidades. RN-02: a % é derivada, nunca editada. */
export type Fase = 'PROSPECCAO' | 'REUNIAO' | 'PROPOSTA' | 'NEGOCIACAO' | 'NEG_AVANCADA' | 'FECHAMENTO';

export const FASES: ReadonlyArray<{ fase: Fase; rotulo: string; ordem: number; probabilidade: number }> = [
  { fase: 'PROSPECCAO', rotulo: 'Prospecção', ordem: 1, probabilidade: 0 },
  { fase: 'REUNIAO', rotulo: 'Reunião', ordem: 2, probabilidade: 10 },
  { fase: 'PROPOSTA', rotulo: 'Proposta', ordem: 3, probabilidade: 25 },
  { fase: 'NEGOCIACAO', rotulo: 'Negociação', ordem: 4, probabilidade: 50 },
  { fase: 'NEG_AVANCADA', rotulo: 'Neg. Avançada', ordem: 5, probabilidade: 75 },
  { fase: 'FECHAMENTO', rotulo: 'Fechamento', ordem: 6, probabilidade: 90 },
];

function buscar(f: Fase) {
  const item = FASES.find((x) => x.fase === f);
  if (!item) throw new Error(`Fase desconhecida: ${f}`);
  return item;
}

export function probabilidadeDe(f: Fase): number {
  return buscar(f).probabilidade;
}

export function ordemDe(f: Fase): number {
  return buscar(f).ordem;
}
