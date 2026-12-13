import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import type { MetaReversaResposta } from '@/contracts/api';
import { cn } from '@/lib/cn';

/** Do topo para o fundo do funil; a largura decrescente desenha o funil. */
function niveis({ necessario, atual, lacuna }: MetaReversaResposta) {
  return [
    { chave: 'prospects', rotulo: 'Prospects', largura: 'sm:w-full', necessario: necessario.prospects, atual: atual.prospects, lacuna: lacuna.prospects },
    { chave: 'reunioes', rotulo: 'Reuniões', largura: 'sm:w-11/12', necessario: necessario.reunioes, atual: atual.reunioes, lacuna: lacuna.reunioes },
    { chave: 'propostas', rotulo: 'Propostas', largura: 'sm:w-5/6', necessario: necessario.propostas, atual: atual.propostas, lacuna: lacuna.propostas },
    { chave: 'vendas', rotulo: 'Vendas', largura: 'sm:w-3/4', necessario: necessario.vendas, atual: atual.ganhasNoMes, lacuna: lacuna.fechamentos },
  ];
}

export function Funil({ resultado }: { resultado: MetaReversaResposta }) {
  const lista = niveis(resultado);
  const falta = lista.some((n) => n.lacuna > 0);

  return (
    <section aria-labelledby="titulo-funil" className="flex flex-col gap-3" data-testid="funil">
      <h2 id="titulo-funil" className="text-lg font-semibold text-slate-900">
        Funil necessário x atual
      </h2>
      {falta ? (
        <Alert variant="aviso" titulo="Volte ao topo do funil" data-testid="aviso-topo">
          O volume atual não sustenta a meta. Gere novos prospects e avance as oportunidades abertas.
        </Alert>
      ) : (
        <Alert variant="sucesso" titulo="Volume suficiente" data-testid="volume-ok">
          O funil atual cobre o necessário em todos os níveis.
        </Alert>
      )}
      <ol className="flex flex-col items-center gap-2">
        {lista.map((n) => {
          const abaixo = n.lacuna > 0;
          return (
            <li
              key={n.chave}
              data-testid={`nivel-${n.chave}`}
              data-destaque={abaixo}
              className={cn(
                'w-full rounded-lg border-2 p-3',
                n.largura,
                abaixo ? 'border-amber-600 bg-amber-50' : 'border-slate-300 bg-white',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">{n.rotulo}</h3>
                <Badge variant={abaixo ? 'aviso' : 'sucesso'}>{abaixo ? 'Abaixo do necessário' : 'Suficiente'}</Badge>
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
                {[
                  ['necessario', 'Necessário', n.necessario],
                  ['atual', n.chave === 'vendas' ? 'Ganhas no mês' : 'Atual', n.atual],
                  ['lacuna', 'Lacuna', n.lacuna],
                ].map(([campo, rotulo, valor]) => (
                  <div key={campo}>
                    <dt className="text-xs text-slate-700">{rotulo}</dt>
                    <dd data-testid={`${n.chave}-${campo}`} className="text-xl font-bold text-slate-900">
                      {valor}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
