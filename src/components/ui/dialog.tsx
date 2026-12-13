'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './button';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
  'data-testid'?: string;
}

/**
 * Diálogo modal sobre o `<dialog>` nativo: prende o foco, fecha com Esc ou clique fora e devolve o
 * foco a quem abriu. O conteúdo só existe enquanto `open`. Para focar um campo ao abrir, marque-o
 * com `data-autofocus`.
 */
export function Dialog({ open, onOpenChange, title, description, children, className, ...props }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const idDescricao = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    } else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      aria-describedby={description ? idDescricao : undefined}
      className={cn(
        'm-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg rounded-lg bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50',
        className,
      )}
      onCancel={(e) => {
        e.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => {
        // O navegador pode fechar sozinho (ex.: Esc repetido).
        if (open) onOpenChange(false);
      }}
      onMouseDown={(e) => {
        // Pelas coordenadas, para a barra de rolagem do diálogo não contar como "fora".
        const r = e.currentTarget.getBoundingClientRect();
        const fora = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (e.target === e.currentTarget && fora) onOpenChange(false);
      }}
      {...props}
    >
      {open && (
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id={idTitulo} className="text-lg font-semibold">
                {title}
              </h2>
              {description && (
                <p id={idDescricao} className="mt-1 text-sm text-slate-600">
                  {description}
                </p>
              )}
            </div>
            <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => onOpenChange(false)}>
              <X aria-hidden className="size-4" />
            </Button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2">{children}</div>;
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  carregando?: boolean;
  variant?: 'default' | 'destructive';
}

export function ConfirmDialog({ confirmLabel = 'Confirmar', onConfirm, carregando, variant, ...props }: ConfirmDialogProps) {
  return (
    <Dialog {...props} data-testid="dialogo-confirmacao">
      <DialogFooter>
        <Button variant="outline" onClick={() => props.onOpenChange(false)}>
          Cancelar
        </Button>
        <Button variant={variant} carregando={carregando} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
