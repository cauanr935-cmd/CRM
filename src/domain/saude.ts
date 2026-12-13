import { SAUDE } from './config';
import { mesDe } from './datas';
import { FASES, ordemDe, type Fase } from './fases';
import type { OportunidadeCalc } from './tipos';

export type Alerta = {
  codigo:
    | 'CONCENTRADO'
    | 'TOPO_VAZIO'
    | 'NADA_MADURO'
    | 'PARADA'
    | 'SEM_PROXIMO_PASSO'
    | 'ATRASADA'
    | 'META_DESCOBERTA';
  severidade: 'aviso' | 'critico';
  oportunidadeId?: string;
  mensagem: string;
};

const DIA_MS = 24 * 60 * 60 * 1000;

/** RN-20: um único alerta, mesmo se duas fases empatarem no limite (cita a primeira do funil). */
function funilConcentrado(abertas: OportunidadeCalc[]): Alerta[] {
  if (abertas.length < SAUDE.concentracaoMinAbertas) return [];
  const fase = FASES.find(
    (f) => abertas.filter((o) => o.fase === f.fase).length * 100 >= abertas.length * SAUDE.concentracaoPct,
  );
  if (!fase) return [];
  return [
    {
      codigo: 'CONCENTRADO',
      severidade: 'aviso',
      mensagem: `Funil concentrado: ${SAUDE.concentracaoPct}% ou mais das oportunidades abertas estão em ${fase.rotulo}. Distribua o esforço entre as outras fases.`,
    },
  ];
}

/** RN-21 e RN-22. */
function lacunasDoFunil(abertas: OportunidadeCalc[]): Alerta[] {
  const lista: Alerta[] = [];
  const algumaAte = (f: Fase) => abertas.some((o) => ordemDe(o.fase) <= ordemDe(f));
  const algumaDesde = (f: Fase) => abertas.some((o) => ordemDe(o.fase) >= ordemDe(f));
  if (!algumaAte('REUNIAO')) {
    lista.push({
      codigo: 'TOPO_VAZIO',
      severidade: 'critico',
      mensagem: 'Topo vazio: nada em Prospecção ou Reunião. Sem novos contatos agora, faltarão vendas adiante.',
    });
  }
  if (!algumaDesde('NEGOCIACAO')) {
    lista.push({
      codigo: 'NADA_MADURO',
      severidade: 'aviso',
      mensagem: 'Nada maduro: nenhuma oportunidade aberta chegou a Negociação. Avance as conversas em andamento.',
    });
  }
  return lista;
}

/** RN-23, RN-24 e RN-25. */
function alertasDaOportunidade(o: OportunidadeCalc, hoje: Date): Alerta[] {
  const lista: Alerta[] = [];
  const oportunidadeId = o.id;
  if (hoje.getTime() - o.ultimaInteracaoEm.getTime() >= SAUDE.diasParada * DIA_MS) {
    lista.push({
      codigo: 'PARADA',
      severidade: 'aviso',
      oportunidadeId,
      mensagem: `Oportunidade parada: sem interação há ${SAUDE.diasParada} dias ou mais. Retome o contato.`,
    });
  }
  if (ordemDe(o.fase) >= ordemDe('REUNIAO') && (!o.proximaAcaoEm || o.proximaAcaoEm.getTime() < hoje.getTime())) {
    lista.push({
      codigo: 'SEM_PROXIMO_PASSO',
      severidade: 'critico',
      oportunidadeId,
      mensagem: 'Sem próximo passo: agende a próxima ação com uma data futura.',
    });
  }
  if (o.mesExpectativa < mesDe(hoje)) {
    lista.push({
      codigo: 'ATRASADA',
      severidade: 'aviso',
      oportunidadeId,
      mensagem: 'Fechamento atrasado: o mês previsto já passou. Revise a expectativa ou encerre a oportunidade.',
    });
  }
  return lista;
}

/**
 * Saúde do funil (RN-20 a RN-26). Só oportunidades abertas geram alertas (RN-03).
 * `cobertura` é a cobertura da meta do mês em % (RN-14), ou `null` se não houver meta.
 */
export function alertas(os: OportunidadeCalc[], hoje: Date, cobertura: number | null): Alerta[] {
  const abertas = os.filter((o) => o.status === 'ABERTA');
  const lista = [
    ...funilConcentrado(abertas),
    ...lacunasDoFunil(abertas),
    ...abertas.flatMap((o) => alertasDaOportunidade(o, hoje)),
  ];
  if (cobertura !== null && cobertura < SAUDE.coberturaMinimaPct) {
    lista.push({
      codigo: 'META_DESCOBERTA',
      severidade: 'aviso',
      mensagem: 'Meta descoberta: o forecast do mês ainda não alcança a meta. Reforce o funil ou antecipe fechamentos.',
    });
  }
  return lista;
}
