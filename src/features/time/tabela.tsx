import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { ForecastDTO, LinhaVendedorDTO, ResumoDTO } from '@/contracts/api';
import { formatBRL, formatPercentual } from '@/lib/formatos';

const COLUNAS = ['Bruto', 'Balanceado', 'Diferença %', 'Realizado', 'Meta', 'Cobertura', 'Alertas críticos'];

/** Todos os números vêm da API, inclusive os do time. */
function Valores({ resumo, forecast }: { resumo: ResumoDTO; forecast: ForecastDTO }) {
  const celulas = [
    ['bruto', formatBRL(resumo.brutoCentavos)],
    ['balanceado', formatBRL(resumo.ponderadoCentavos)],
    ['diferenca', formatPercentual(resumo.diferencaPct)],
    ['realizado', formatBRL(forecast.realizadoCentavos)],
    ['meta', forecast.metaCentavos === null ? '—' : formatBRL(forecast.metaCentavos)],
    ['cobertura', formatPercentual(forecast.coberturaPct)],
  ];
  return celulas.map(([id, texto]) => (
    <TableCell key={id} data-testid={id} className="text-right whitespace-nowrap tabular-nums">
      {texto}
    </TableCell>
  ));
}

export function TabelaTime({
  linhas,
  resumo,
  forecast,
  onEditarMeta,
}: {
  linhas: LinhaVendedorDTO[];
  resumo: ResumoDTO;
  forecast: ForecastDTO;
  onEditarMeta: (linha: LinhaVendedorDTO) => void;
}) {
  return (
    <Table label="Indicadores por vendedor" data-testid="tabela-time">
      <TableHeader>
        <TableRow>
          <TableHead>Vendedor</TableHead>
          {COLUNAS.map((c) => (
            <TableHead key={c} className="text-right">
              {c}
            </TableHead>
          ))}
          <TableHead>
            <span className="sr-only">Ações</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {linhas.map((linha) => (
          <TableRow key={linha.userId} data-testid={`linha-${linha.userId}`}>
            <th scope="row" className="px-3 py-2 text-left font-medium whitespace-nowrap">
              {linha.nome}
            </th>
            <Valores resumo={linha.resumo} forecast={linha.forecast} />
            <TableCell data-testid="alertas-criticos" className="text-right tabular-nums">
              {linha.qtdAlertasCriticos}
            </TableCell>
            <TableCell className="text-right">
              <Button
                variant="outline"
                size="sm"
                aria-label={`Editar meta de ${linha.nome}`}
                onClick={() => onEditarMeta(linha)}
              >
                Editar meta
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow data-testid="linha-time">
          <th scope="row" className="px-3 py-2 text-left">
            Time
          </th>
          <Valores resumo={resumo} forecast={forecast} />
          <TableCell />
          <TableCell />
        </TableRow>
      </TableFooter>
    </Table>
  );
}
