import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export const classesDeControle =
  'w-full rounded-md border border-slate-400 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 aria-invalid:border-red-700 disabled:cursor-not-allowed disabled:bg-slate-100 read-only:bg-slate-100';

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return <input type={type} className={cn(classesDeControle, 'h-10', className)} {...props} />;
}

export function Textarea({ className, rows = 3, ...props }: ComponentProps<'textarea'>) {
  return <textarea rows={rows} className={cn(classesDeControle, 'py-2', className)} {...props} />;
}
