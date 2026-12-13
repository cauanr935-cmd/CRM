'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState, LoadingState } from '@/components/ui/states';
import type { DashboardResposta } from '@/contracts/api';
import { useOwnerFiltro } from '@/features/shell/use-owner-filtro';
import { api } from '@/lib/api-client';
import { formatBRL, formatMes, formatPercentual } from '@/lib/formatos';
import { useConsulta } from '@/lib/use-consulta';
import { Alertas } from './alertas';
import { GraficoFases, GraficoMeses, GraficoTotais } from './graficos';

export function Dashboard() {
  const { ownerId } = useOwnerFiltro();
  const consulta = useConsulta(['dashboard', ownerId], () => api.dashboard({ ownerId }));
  const { dados } = consulta;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        titulo="Dashboard"
        descricao={dados ? `Funil em aberto e resultado de ${formatMes(dados.mes)}.` : undefined}
      />
      {consulta.erro ? (
        <ErrorState erro={consulta.erro} onTentarNovamente={() => void consulta.recarregar()} />
      ) : dados ? (
        <Conteudo dados={dados} />
      ) : (
        <LoadingState />
      )}
    </div>
  );
}

function Indicador({ id, rotulo, valor, nota }: { id: string; rotulo: string; valor: string; nota: string }) {
  return (
    <Card data-testid={`card-${id}`} className="min-w-0 p-4">
      <dt className="text-sm font-medium text-slate-600">{rotulo}</dt>
      <dd>
        <span data-testid="valor" className="block text-2xl font-semibold break-words text-slate-900">
          {valor}
        </span>
        <span className="block text-xs text-slate-600">{nota}</span>
      </dd>
    </Card>
  );
}

function Secao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: React.ReactNode }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        {descricao && <CardDescription>{descricao}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Conteudo({ dados }: { dados: DashboardResposta }) {
  const { resumo, forecast } = dados;
  const semMeta = forecast.metaCentavos === null;
  return (
    <>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador id="bruto" rotulo="Bruto" valor={formatBRL(resumo.brutoCentavos)} nota="Volume total em aberto" />
        <Indicador
          id="balanceado"
          rotulo="Balanceado"
          valor={formatBRL(resumo.ponderadoCentavos)}
          nota="Ponderado pela chance de cada fase"
        />
        <Indicador
          id="diferenca"
          rotulo="Diferença %"
          valor={formatPercentual(resumo.diferencaPct)}
          nota="Quanto o Balanceado fica abaixo do Bruto"
        />
        <Indicador
          id="realizado"
          rotulo="Realizado do mês"
          valor={formatBRL(forecast.realizadoCentavos)}
          nota="Vendas ganhas no mês"
        />
        <Indicador
          id="meta"
          rotulo="Meta"
          valor={forecast.metaCentavos === null ? '—' : formatBRL(forecast.metaCentavos)}
          nota={semMeta ? 'Nenhuma meta definida para o mês' : 'Meta do mês'}
        />
        <Indicador
          id="forecast"
          rotulo="Forecast"
          valor={formatBRL(forecast.forecastCentavos)}
          nota="Realizado mais o Balanceado previsto para o mês"
        />
        <Indicador
          id="cobertura"
          rotulo="Cobertura"
          valor={formatPercentual(forecast.coberturaPct)}
          nota={semMeta ? 'Precisa de uma meta' : 'Forecast em relação à meta'}
        />
      </dl>

      <p data-testid="explicacao" className="rounded-md border border-indigo-300 bg-indigo-50 p-3 text-sm text-indigo-950">
        Para planejar, use o <strong>Balanceado</strong>: ele desconta a chance de cada negócio ainda não fechar. O{' '}
        <strong>Bruto</strong> serve para medir o volume de oportunidades em andamento, não o que se espera receber.
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <Secao titulo="Bruto x Balanceado">
          <GraficoTotais resumo={resumo} />
        </Secao>
        <Secao titulo="Alertas do funil">
          <Alertas alertas={dados.alertas} />
        </Secao>
        <Secao titulo="Por fase" descricao="Barras: valor bruto. Rótulo: quantidade e valor.">
          <GraficoFases porFase={dados.porFase} />
        </Secao>
        <Secao
          titulo="Por mês de fechamento"
          descricao="Valor bruto por mês previsto. Meses já vencidos aparecem em vermelho, marcados como atrasados."
        >
          <GraficoMeses porMes={dados.porMes} />
        </Secao>
      </div>
    </>
  );
}
