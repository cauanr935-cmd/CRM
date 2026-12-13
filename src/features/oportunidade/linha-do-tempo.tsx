import type { AtividadeDTO, HistoricoDTO } from '@/contracts/api';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { formatDataHora, ROTULO_ATIVIDADE, ROTULO_STATUS, rotuloFase } from '@/lib/formatos';

function descreverMudanca(h: HistoricoDTO): string {
  if (!h.deStatus) return `Oportunidade criada em ${h.paraFase ? rotuloFase(h.paraFase) : 'aberto'}`;
  if (h.paraStatus && h.deStatus !== h.paraStatus) {
    return `Status: ${ROTULO_STATUS[h.deStatus]} → ${ROTULO_STATUS[h.paraStatus]}`;
  }
  return `Fase: ${h.deFase ? rotuloFase(h.deFase) : '—'} → ${h.paraFase ? rotuloFase(h.paraFase) : '—'}`;
}

/** Histórico e atividades juntos, do mais recente para o mais antigo. */
export function LinhaDoTempo({ historico, atividades }: { historico: HistoricoDTO[]; atividades: AtividadeDTO[] }) {
  const itens = [
    ...historico.map((h) => ({
      id: `h-${h.id}`,
      em: h.em,
      autor: h.userNome,
      rotulo: 'Histórico',
      texto: descreverMudanca(h),
      pulou: h.pulouFases,
    })),
    ...atividades.map((a) => ({
      id: `a-${a.id}`,
      em: a.em,
      autor: a.userNome,
      rotulo: ROTULO_ATIVIDADE[a.tipo],
      texto: a.descricao,
      pulou: false,
    })),
  ].sort((a, b) => Date.parse(b.em) - Date.parse(a.em));

  if (!itens.length) return <EmptyState titulo="Nada registrado ainda" />;

  return (
    <ol data-testid="linha-do-tempo" className="flex flex-col gap-3 border-l-2 border-slate-200 pl-4">
      {itens.map((item) => (
        <li key={item.id}>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <Badge variant="neutro">{item.rotulo}</Badge>
            <time dateTime={item.em}>{formatDataHora(item.em)}</time>
            <span>{item.autor}</span>
            {item.pulou && <Badge variant="aviso">Pulou fases</Badge>}
          </div>
          <p className="mt-1 text-sm break-words whitespace-pre-wrap">{item.texto}</p>
        </li>
      ))}
    </ol>
  );
}
