'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import type { DashboardResposta } from '@/contracts/api';
import { useOwnerFiltro } from '@/features/shell/use-owner-filtro';

type Alerta = DashboardResposta['alertas'][number];

/** Críticos primeiro; dentro da mesma severidade vale a ordem da API. */
const peso = (a: Alerta) => (a.severidade === 'critico' ? 0 : 1);

export function Alertas({ alertas }: { alertas: Alerta[] }) {
  const { href } = useOwnerFiltro();
  if (alertas.length === 0) return <p className="text-sm text-slate-600">Nenhum alerta no momento.</p>;
  return (
    <ul data-testid="alertas" className="flex flex-col divide-y divide-slate-200">
      {[...alertas]
        .sort((a, b) => peso(a) - peso(b))
        .map((a) => (
          <li key={`${a.codigo}-${a.oportunidadeId ?? 'funil'}`} className="flex flex-col items-start gap-1 py-2 text-sm">
            <Badge variant={a.severidade === 'critico' ? 'critico' : 'aviso'}>
              {a.severidade === 'critico' ? 'Crítico' : 'Aviso'}
            </Badge>
            {a.oportunidadeId && (
              <Link
                href={href(`/oportunidades/${encodeURIComponent(a.oportunidadeId)}`)}
                className="font-medium text-indigo-800 underline"
              >
                {[a.empresaNome, a.oportunidadeTitulo].filter(Boolean).join(' · ')}
              </Link>
            )}
            <span className="text-slate-700">{a.mensagem}</span>
          </li>
        ))}
    </ul>
  );
}
