import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

/** `rotulo=""` deixa o ícone só decorativo (quando o texto ao lado já explica). */
export function Spinner({ className, rotulo = 'Carregando' }: { className?: string; rotulo?: string }) {
  return (
    <span role={rotulo ? 'status' : undefined} className="inline-flex">
      <LoaderCircle aria-hidden className={cn('size-5 animate-spin', className)} />
      {rotulo && <span className="sr-only">{rotulo}</span>}
    </span>
  );
}
