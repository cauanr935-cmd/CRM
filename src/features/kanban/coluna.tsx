'use client';

import { useDroppable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import type { TotalFaseDTO } from '@/contracts/api';
import { probabilidadeDe } from '@/domain/fases';
import { cn } from '@/lib/cn';
import { formatBRL, formatPercentual, rotuloFase } from '@/lib/formatos';

/** Uma fase do funil. Os totais chegam prontos da API (`porFase`). */
export function Coluna({ total, children }: { total: TotalFaseDTO; children: ReactNode }) {
  const { fase } = total;
  const { setNodeRef, isOver } = useDroppable({ id: fase });
  const id = `coluna-${fase}`;
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`${id}-titulo`}
      data-testid={id}
      className={cn('flex min-h-96 flex-col gap-2 rounded-lg bg-slate-200/60 p-2', isOver && 'bg-indigo-100 ring-2 ring-indigo-500')}
    >
      <header className="border-b border-slate-300 pb-2">
        <h2 id={`${id}-titulo`} className="flex items-baseline justify-between gap-1 text-sm font-semibold text-slate-900">
          {rotuloFase(fase)}
          <span className="text-xs font-normal text-slate-700">{formatPercentual(probabilidadeDe(fase))}</span>
        </h2>
        <dl className="mt-1 text-xs text-slate-700">
          {[
            ['Qtd.', 'qtd', total.qtd],
            ['Bruto', 'bruto', formatBRL(total.brutoCentavos)],
            ['Ponderado', 'ponderado', formatBRL(total.ponderadoCentavos)],
          ].map(([rotulo, chave, valor]) => (
            <div key={chave} className="flex flex-wrap justify-between gap-x-1">
              <dt>{rotulo}</dt>
              <dd data-testid={`${id}-${chave}`} className="font-medium">
                {valor}
              </dd>
            </div>
          ))}
        </dl>
      </header>
      <ul className="flex flex-col gap-2">{children}</ul>
    </section>
  );
}
