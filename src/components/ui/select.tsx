import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { classesDeControle } from './input';

/** `<select>` nativo estilizado: passe `<option>` como filhos. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(classesDeControle, 'h-10 pr-8', className)} {...props} />;
}
