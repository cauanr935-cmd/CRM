'use client';

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import type { OportunidadeDTO } from '@/contracts/api';
import { useOwnerFiltro } from '@/features/shell/use-owner-filtro';
import { FASES, type Fase } from '@/domain/fases';
import { validarMudancaFase } from '@/domain/transicoes';
import { api, ApiError, mensagemDeErro } from '@/lib/api-client';
import { rotuloFase } from '@/lib/formatos';
import { useConsulta } from '@/lib/use-consulta';
import { Card, CardFantasma } from './card';
import { Coluna } from './coluna';

/** Com o mouse vale a coluna sob o cursor; no teclado não há cursor, vale a sobreposição. */
const colisao: CollisionDetection = (args) => (args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args));

/** No arraste por teclado, cada seta para o lado pula para a coluna vizinha. */
const colunaVizinha: KeyboardCoordinateGetter = (evento, { context }) => {
  if (!evento.code.startsWith('Arrow')) return;
  evento.preventDefault();
  const passo = evento.code === 'ArrowRight' ? 1 : evento.code === 'ArrowLeft' ? -1 : 0;
  const atual = context.over?.id ?? context.active?.data.current?.fase;
  const destino = FASES[FASES.findIndex((f) => f.fase === atual) + passo];
  const area = passo && destino ? context.droppableRects.get(destino.fase) : undefined;
  return area ? { x: area.left + 8, y: area.top + 8 } : undefined;
};

export function Kanban() {
  const { ownerId, href } = useOwnerFiltro();
  const toast = useToast();
  const consulta = useConsulta(['kanban', ownerId], () => api.oportunidades.listar({ status: 'ABERTA', ownerId }));
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [pulo, setPulo] = useState<{ oportunidade: OportunidadeDTO; fase: Fase } | null>(null);
  const focar = useRef<string | null>(null);
  const sensores = useSensors(
    // A distância mínima deixa o clique no link funcionar.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: colunaVizinha }),
  );
  const { dados } = consulta;

  // O card muda de coluna e é recriado: devolve o foco à alça dele.
  useEffect(() => {
    if (!focar.current) return;
    document.querySelector<HTMLElement>(`[data-alca="${focar.current}"]`)?.focus();
    focar.current = null;
  }, [dados]);

  async function gravar(oportunidade: OportunidadeDTO, fase: Fase, confirmarPulo: boolean) {
    if (!dados) return;
    const { id } = oportunidade;
    focar.current = id;
    // Só o card muda na hora; os totais são os que a API devolver.
    consulta.mutar({ ...dados, itens: dados.itens.map((o) => (o.id === id ? { ...o, fase } : o)) });
    try {
      await api.oportunidades.moverFase(id, { fase, confirmarPulo: confirmarPulo || undefined });
    } catch (erro) {
      if (erro instanceof ApiError && erro.code === 'PULO_NAO_CONFIRMADO') setPulo({ oportunidade, fase });
      else toast({ titulo: 'Não foi possível mover', descricao: mensagemDeErro(erro), variante: 'erro' });
    }
    focar.current = id;
    await consulta.recarregar();
  }

  function mover(id: string, fase: Fase) {
    const oportunidade = dados?.itens.find((o) => o.id === id);
    if (!oportunidade || oportunidade.fase === fase) return;
    if (validarMudancaFase(oportunidade.fase, fase).pulouFases) setPulo({ oportunidade, fase });
    else void gravar(oportunidade, fase, false);
  }

  function passo(o: OportunidadeDTO, direcao: -1 | 1) {
    const destino = FASES[FASES.findIndex((f) => f.fase === o.fase) + direcao];
    if (destino) mover(o.id, destino.fase);
  }

  function soltar({ active, over }: DragEndEvent) {
    setArrastando(null);
    if (over) mover(String(active.id), over.id as Fase);
  }

  const nome = (id: string | number) => dados?.itens.find((o) => o.id === id)?.empresaNome ?? 'oportunidade';
  const ativa = dados?.itens.find((o) => o.id === arrastando);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        titulo="Kanban"
        descricao="Arraste os cards entre as fases. No teclado, foque a alça do card e use Shift + seta, ou espaço para pegar e soltar."
      />
      {consulta.erro ? (
        <ErrorState erro={consulta.erro} onTentarNovamente={() => void consulta.recarregar()} />
      ) : !dados ? (
        <LoadingState />
      ) : (
        <>
          {dados.itens.length === 0 && (
            <EmptyState titulo="Nenhuma oportunidade aberta" descricao="As oportunidades abertas aparecem aqui, separadas por fase." />
          )}
          <DndContext
            id="kanban"
            sensors={sensores}
            collisionDetection={colisao}
            onDragStart={({ active }) => setArrastando(String(active.id))}
            onDragCancel={() => setArrastando(null)}
            onDragEnd={soltar}
            accessibility={{
              screenReaderInstructions: {
                draggable:
                  'Para mover, pressione espaço, escolha a fase com as setas para os lados e pressione espaço de novo. Esc cancela. Shift mais seta move uma fase direto.',
              },
              announcements: {
                onDragStart: ({ active }) => `${nome(active.id)} selecionada.`,
                onDragOver: ({ active, over }) => (over ? `${nome(active.id)} sobre ${rotuloFase(over.id as Fase)}.` : undefined),
                onDragEnd: ({ active, over }) => (over ? `${nome(active.id)} solta em ${rotuloFase(over.id as Fase)}.` : undefined),
                onDragCancel: ({ active }) => `Movimento de ${nome(active.id)} cancelado.`,
              },
            }}
          >
            <div className="relative grid auto-cols-[minmax(11rem,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2">
              {dados.porFase.map((total) => (
                <Coluna key={total.fase} total={total}>
                  {dados.itens
                    .filter((o) => o.fase === total.fase)
                    .map((o) => (
                      <Card key={o.id} oportunidade={o} href={href(`/oportunidades/${o.id}`)} onPasso={(d) => passo(o, d)} />
                    ))}
                </Coluna>
              ))}
            </div>
            <DragOverlay dropAnimation={null}>{ativa && <CardFantasma oportunidade={ativa} />}</DragOverlay>
          </DndContext>
        </>
      )}
      <ConfirmDialog
        open={pulo !== null}
        onOpenChange={(aberto) => !aberto && setPulo(null)}
        title="Pular fases?"
        description={
          pulo &&
          `${pulo.oportunidade.empresaNome}: de ${rotuloFase(pulo.oportunidade.fase)} para ${rotuloFase(pulo.fase)}. Pular fases é colher a fruta verde. Confirmar?`
        }
        onConfirm={() => {
          if (!pulo) return;
          setPulo(null);
          void gravar(pulo.oportunidade, pulo.fase, true);
        }}
      />
    </div>
  );
}
