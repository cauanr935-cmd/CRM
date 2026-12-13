import { cloneElement, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Label } from './label';

interface FieldProps {
  /** Vira o `id` do controle filho. */
  id: string;
  label: ReactNode;
  erro?: string;
  dica?: ReactNode;
  className?: string;
  /** Um único controle (Input, Select, Textarea, InputMoeda). */
  children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }>;
}

/** Rótulo + controle + dica/erro, já ligados para leitores de tela. O erro tem `id` `<id>-erro`. */
export function Field({ id, label, erro, dica, className, children }: FieldProps) {
  const descricao = [dica ? `${id}-dica` : '', erro ? `${id}-erro` : ''].filter(Boolean).join(' ');
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label htmlFor={id}>{label}</Label>
      {cloneElement(children, { id, 'aria-invalid': erro ? true : undefined, 'aria-describedby': descricao || undefined })}
      {dica && (
        <p id={`${id}-dica`} className="text-xs text-slate-600">
          {dica}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}
