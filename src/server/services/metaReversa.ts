/** Calculadora de meta reversa (RN-15 a RN-18). */
import 'server-only';
import type { EntradaMetaReversaDTO, MetaReversaQuery, MetaReversaResposta } from '../../contracts/api';
import { mesAtual } from '../../domain/datas';
import {
  calcularMetaReversa,
  lacunaFechamentos,
  taxasHistoricas,
  volumeAtual,
} from '../../domain/metaReversa';
import { listarHistoricoParaTaxas } from '../repositories/historico';
import { listarParaDashboard, paraCalc } from '../repositories/oportunidades';
import { ctxDe, donoDoEscopo, type Ator } from './escopo';
import { agoraDoSistema } from './relogio';

export async function simularMetaReversa(
  ator: Ator,
  entrada: EntradaMetaReversaDTO,
  query: MetaReversaQuery = {},
  agora: Date = agoraDoSistema(),
): Promise<MetaReversaResposta> {
  const necessario = calcularMetaReversa(entrada);
  const dono = await donoDoEscopo(ator, query.ownerId);
  const ctx = ctxDe(ator);
  const [registros, historico] = await Promise.all([
    listarParaDashboard(ctx, { ownerId: dono }),
    listarHistoricoParaTaxas(ctx, { ownerId: dono }),
  ]);
  const atual = volumeAtual(registros.map(paraCalc), query.mes ?? mesAtual(agora));
  // `lacunaFechamentos` é "necessário menos atual, com mínimo 0" e vale para os quatro níveis.
  return {
    necessario,
    atual,
    lacuna: {
      prospects: lacunaFechamentos(necessario.prospects, atual.prospects),
      reunioes: lacunaFechamentos(necessario.reunioes, atual.reunioes),
      propostas: lacunaFechamentos(necessario.propostas, atual.propostas),
      fechamentos: lacunaFechamentos(necessario.vendas, atual.ganhasNoMes),
    },
    taxasSugeridas: taxasHistoricas(historico, agora),
  };
}
