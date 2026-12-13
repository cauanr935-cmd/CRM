'use client';

import { useDraggable } from '@dnd-kit/core';
import { CalendarX, Clock, GripVertical, TriangleAlert, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { KeyboardEvent, PointerEventHandler, ReactNode } from 'react';
import type { AlertaDTO, OportunidadeDTO } from '@/contracts/api';
import { cn } from '@/lib/cn';
import { formatBRL, formatMes } from '@/lib/formatos';

const ICONES: Partial<Record<AlertaDTO['codigo'], { Icone: LucideIcon; rotulo: string }>> = {
  PARADA: { Icone: Clock, rotulo: 'Oportunidade parada' },
  SEM_PROXIMO_PASSO: { Icone: CalendarX, rotulo: 'Sem próximo passo' },
  ATRASADA: { Icone: TriangleAlert, rotulo: 'Fechamento atrasado' },
};

const CLASSES = 'flex gap-1 rounded-md border border-slate-300 bg-white p-2 text-sm shadow-sm';

function Conteudo({ oportunidade: o, titulo }: { oportunidade: OportunidadeDTO; titulo: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 break-words">
      <p className="font-semibold text-slate-900">{o.empresaNome}</p>
      {titulo}
      <p className="mt-1 font-medium text-slate-900">{formatBRL(o.valorCentavos)}</p>
      <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
        <span>{formatMes(o.mesExpectativa)}</span>
        <span className="flex gap-1">
          {o.alertas.map((a) => {
            const icone = ICONES[a.codigo];
            if (!icone) return null;
            return (
              <span
                key={a.codigo}
                role="img"
                aria-label={icone.rotulo}
                title={a.mensagem}
                data-testid={`alerta-${a.codigo}`}
                className={a.severidade === 'critico' ? 'text-red-700' : 'text-amber-700'}
              >
                <icone.Icone aria-hidden className="size-4" />
              </span>
            );
          })}
        </span>
      </div>
    </div>
  );
}

/** Cópia que acompanha o cursor durante o arraste. */
export function CardFantasma({ oportunidade }: { oportunidade: OportunidadeDTO }) {
  return (
    <div className={cn(CLASSES, 'cursor-grabbing shadow-lg')}>
      <GripVertical aria-hidden className="size-4 shrink-0 text-slate-500" />
      <Conteudo oportunidade={oportunidade} titulo={<p className="text-slate-700">{oportunidade.titulo}</p>} />
    </div>
  );
}

export function Card({
  oportunidade: o,
  href,
  onPasso,
}: {
  oportunidade: OportunidadeDTO;
  href: string;
  /** Atalho do teclado: uma fase para trás (-1) ou para frente (1). */
  onPasso: (passo: -1 | 1) => void;
}) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: o.id,
    data: { fase: o.fase },
  });

  function aoTeclar(evento: KeyboardEvent) {
    const passo = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
    if (!isDragging && evento.shiftKey && passo) {
      evento.preventDefault();
      onPasso(passo);
    } else listeners?.onKeyDown?.(evento);
  }

  return (
    <li
      ref={setNodeRef}
      data-testid={`card-${o.id}`}
      onPointerDown={listeners?.onPointerDown as PointerEventHandler | undefined}
      className={cn(CLASSES, 'cursor-grab', isDragging && 'opacity-40')}
    >
      {/* A alça é o alvo do teclado e do toque; o mouse arrasta o card inteiro. */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        onKeyDown={aoTeclar}
        aria-label={`Mover ${o.empresaNome}: ${o.titulo}`}
        data-alca={o.id}
        className="h-fit shrink-0 cursor-grab touch-none rounded text-slate-500"
      >
        <GripVertical aria-hidden className="size-4" />
      </button>
      <Conteudo
        oportunidade={o}
        titulo={
          // draggable={false}: o arraste nativo de link cancelaria o do kanban.
          <Link href={href} draggable={false} className="block text-indigo-700 underline underline-offset-2">
            {o.titulo}
          </Link>
        }
      />
    </li>
  );
}
