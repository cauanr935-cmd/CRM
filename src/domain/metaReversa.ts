import { HISTORICO, TAXAS_PADRAO } from './config';
import { mesDe } from './datas';
import { ordemDe } from './fases';
import { ceilDiv } from './money';
import type { HistoricoCalc, OportunidadeCalc, Status } from './tipos';

export interface EntradaMetaReversa {
  metaCentavos: number;
  ticketMedioCentavos: number;
  taxaPropostaVenda: number;
  taxaReuniaoProposta: number;
  taxaProspectReuniao: number;
}

/** Entrada inválida da meta reversa; `campo` diz qual entrada corrigir. */
export class ErroValidacaoMetaReversa extends Error {
  constructor(
    readonly campo: keyof EntradaMetaReversa,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroValidacaoMetaReversa';
  }
}

const CAMPOS_TAXA = ['taxaPropostaVenda', 'taxaReuniaoProposta', 'taxaProspectReuniao'] as const;

function validar(e: EntradaMetaReversa): void {
  if (!Number.isSafeInteger(e.metaCentavos) || e.metaCentavos < 0) {
    throw new ErroValidacaoMetaReversa('metaCentavos', 'A meta deve ser um valor em centavos, zero ou maior.');
  }
  if (!Number.isSafeInteger(e.ticketMedioCentavos) || e.ticketMedioCentavos <= 0) {
    throw new ErroValidacaoMetaReversa('ticketMedioCentavos', 'O ticket médio deve ser maior que zero.');
  }
  for (const campo of CAMPOS_TAXA) {
    const taxa = e[campo];
    if (!Number.isInteger(taxa) || taxa < 1 || taxa > 100) {
      throw new ErroValidacaoMetaReversa(campo, 'A taxa deve ser um número inteiro de 1 a 100.');
    }
  }
}

/** RN-15 e RN-16: volumes necessários para a meta, sempre arredondados para cima, sem float. */
export function calcularMetaReversa(e: EntradaMetaReversa): {
  vendas: number;
  propostas: number;
  reunioes: number;
  prospects: number;
} {
  validar(e);
  const vendas = ceilDiv(e.metaCentavos, e.ticketMedioCentavos);
  // Três divisões por até 1% multiplicam o volume por até 1.000.000.
  if (vendas > Math.floor(Number.MAX_SAFE_INTEGER / 1_000_000)) {
    throw new ErroValidacaoMetaReversa('metaCentavos', 'A meta é grande demais para esse ticket médio.');
  }
  const propostas = ceilDiv(vendas * 100, e.taxaPropostaVenda);
  const reunioes = ceilDiv(propostas * 100, e.taxaReuniaoProposta);
  const prospects = ceilDiv(reunioes * 100, e.taxaProspectReuniao);
  return { vendas, propostas, reunioes, prospects };
}

/**
 * RN-17: volume atual. Prospects, reuniões e propostas contam só abertas (da fase em diante);
 * `ganhasNoMes` conta as `GANHA` com `fechadaEm` no mês `YYYY-MM` (fuso de São Paulo).
 * O recorte por vendedor é de quem chama.
 */
export function volumeAtual(
  os: OportunidadeCalc[],
  mes: string,
): { prospects: number; reunioes: number; propostas: number; ganhasNoMes: number } {
  const abertas = os.filter((o) => o.status === 'ABERTA');
  return {
    prospects: abertas.length,
    reunioes: abertas.filter((o) => ordemDe(o.fase) >= ordemDe('REUNIAO')).length,
    propostas: abertas.filter((o) => ordemDe(o.fase) >= ordemDe('PROPOSTA')).length,
    ganhasNoMes: os.filter((o) => o.status === 'GANHA' && o.fechadaEm && mesDe(o.fechadaEm) === mes).length,
  };
}

/** RN-17: quantas vendas ainda faltam fechar no mês (nunca negativo). */
export function lacunaFechamentos(vendasNecessarias: number, ganhasNoMes: number): number {
  return Math.max(0, vendasNecessarias - ganhasNoMes);
}

/** Percentual inteiro (meio para cima), mantido na faixa de 1 a 100 que a calculadora aceita. */
function taxa(numerador: number, denominador: number, padrao: number): number {
  if (denominador === 0) return padrao;
  return Math.max(1, Math.floor((numerador * 200 + denominador) / (denominador * 2)));
}

/**
 * RN-18: taxas calculadas sobre as linhas do `HistoricoFase` dos últimos 180 dias
 * (de `hoje - 180 × 24h` até `hoje`, limites inclusos).
 *
 * - Base: oportunidades distintas com ao menos uma linha na janela; a fase alcançada considera todo
 *   o histórico delas até `hoje`. Com menos de 10,
 *   devolve o padrão do livro e `fonte: 'padrao_livro'`.
 * - "Chegou a X": alguma linha da oportunidade tem `deFase` ou `paraFase` em X ou além (pular fases
 *   conta as intermediárias; voltar de fase não desfaz), ou a oportunidade foi ganha.
 *   Toda oportunidade da base chegou a Prospecção.
 * - "Foi ganha": o `paraStatus` mais recente é `GANHA` (uma reaberta não conta).
 *   A ganha vale como tendo chegado a todas as fases, no numerador e no denominador.
 * - Se ninguém chegou a X, aquela taxa fica no padrão do livro.
 */
export function taxasHistoricas(
  hist: HistoricoCalc[],
  hoje: Date,
): {
  taxaPropostaVenda: number;
  taxaReuniaoProposta: number;
  taxaProspectReuniao: number;
  fonte: 'historico' | 'padrao_livro';
} {
  const fim = hoje.getTime();
  const inicio = fim - HISTORICO.janelaDias * 24 * 60 * 60 * 1000;
  const ativas = new Set(
    hist.filter((h) => h.em.getTime() >= inicio && h.em.getTime() <= fim).map((h) => h.oportunidadeId),
  );
  const linhas = hist
    .filter((h) => ativas.has(h.oportunidadeId) && h.em.getTime() <= fim)
    .sort((a, b) => a.em.getTime() - b.em.getTime());

  const base = new Map<string, { ordem: number; status?: Status }>();
  for (const h of linhas) {
    const op = base.get(h.oportunidadeId) ?? { ordem: ordemDe('PROSPECCAO') };
    for (const fase of [h.deFase, h.paraFase]) {
      if (fase) op.ordem = Math.max(op.ordem, ordemDe(fase));
    }
    if (h.paraStatus) op.status = h.paraStatus;
    base.set(h.oportunidadeId, op);
  }

  if (base.size < HISTORICO.minimoOportunidades) return { ...TAXAS_PADRAO, fonte: 'padrao_livro' };

  const alcancadas = [...base.values()].map((op) =>
    op.status === 'GANHA' ? ordemDe('FECHAMENTO') : op.ordem,
  );
  const chegaram = (fase: 'REUNIAO' | 'PROPOSTA') => alcancadas.filter((o) => o >= ordemDe(fase)).length;
  const reunioes = chegaram('REUNIAO');
  const propostas = chegaram('PROPOSTA');
  const ganhas = [...base.values()].filter((op) => op.status === 'GANHA').length;

  return {
    taxaPropostaVenda: taxa(ganhas, propostas, TAXAS_PADRAO.taxaPropostaVenda),
    taxaReuniaoProposta: taxa(propostas, reunioes, TAXAS_PADRAO.taxaReuniaoProposta),
    taxaProspectReuniao: taxa(reunioes, base.size, TAXAS_PADRAO.taxaProspectReuniao),
    fonte: 'historico',
  };
}
