import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

const alertVariants = cva('rounded-md border p-3 text-sm', {
  variants: {
    variant: {
      info: 'border-indigo-300 bg-indigo-50 text-indigo-950',
      sucesso: 'border-green-300 bg-green-50 text-green-950',
      aviso: 'border-amber-400 bg-amber-50 text-amber-950',
      erro: 'border-red-300 bg-red-50 text-red-950',
    },
  },
  defaultVariants: { variant: 'info' },
});

export type AlertProps = Omit<ComponentProps<'div'>, 'title'> &
  VariantProps<typeof alertVariants> & { titulo?: ReactNode };

/** `erro` é anunciado na hora (role="alert"); os demais, com educação (role="status"). */
export function Alert({ className, variant, titulo, children, ...props }: AlertProps) {
  return (
    <div role={variant === 'erro' ? 'alert' : 'status'} className={cn(alertVariants({ variant }), className)} {...props}>
      {titulo && <p className="font-semibold">{titulo}</p>}
      {children}
    </div>
  );
}
