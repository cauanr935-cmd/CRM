'use client';

import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { EmpresaDetalheDTO } from '@/contracts/api';
import { useSessao } from '@/features/shell/sessao';
import { formatBRL, formatMes, rotuloFase, ROTULO_STATUS } from '@/lib/formatos';

/** Oportunidades e totais vêm prontos da API, já no escopo de quem está logado. */
export function OportunidadesDaEmpresa({ empresa }: { empresa: EmpresaDetalheDTO }) {
  const { isGestor } = useSessao();
  const { oportunidades, totais } = empresa;
  const cartoes = [
    { id: 'empresa-bruto', rotulo: 'Bruto', valor: totais.brutoCentavos },
    { id: 'empresa-balanceado', rotulo: 'Balanceado', valor: totais.ponderadoCentavos },
  ];

  return (
    <section aria-labelledby="titulo-oportunidades" className="flex flex-col gap-3">
      <div>
        <h2 id="titulo-oportunidades" className="text-lg font-semibold text-slate-900">
          Oportunidades
        </h2>
        <p className="text-sm text-slate-600">
          {isGestor ? 'De todo o time.' : 'Apenas as suas.'} Os totais consideram somente as abertas.
        </p>
      </div>

      <div className="grid max-w-md grid-cols-2 gap-3">
        {cartoes.map((c) => (
          <Card key={c.id}>
            <CardContent className="pt-4">
              <p className="text-xs text-slate-600">{c.rotulo}</p>
              <p data-testid={c.id} className="text-lg font-semibold">
                {formatBRL(c.valor)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {oportunidades.length === 0 ? (
        <EmptyState titulo="Nenhuma oportunidade" descricao="Não há oportunidades para mostrar nesta empresa." />
      ) : (
        <Table label="Oportunidades da empresa">
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead>Fase</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Mês</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-right">Balanceado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {oportunidades.map((o) => (
              <TableRow key={o.id} data-testid="linha-oportunidade">
                <th scope="row" className="min-w-44 px-3 py-2 text-left font-medium">
                  <Link href={`/oportunidades/${o.id}`} className="text-indigo-700 underline underline-offset-4">
                    {o.titulo}
                  </Link>
                  {isGestor && <span className="block text-xs font-normal text-slate-600">{o.ownerNome}</span>}
                </th>
                <TableCell className="whitespace-nowrap">{rotuloFase(o.fase)}</TableCell>
                <TableCell>{ROTULO_STATUS[o.status]}</TableCell>
                <TableCell className="whitespace-nowrap">{formatMes(o.mesExpectativa)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">{formatBRL(o.valorCentavos)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">{formatBRL(o.ponderadoCentavos)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
