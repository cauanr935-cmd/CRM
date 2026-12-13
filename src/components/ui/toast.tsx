'use client';

import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Toast {
  titulo: string;
  descricao?: ReactNode;
  variante?: 'info' | 'sucesso' | 'erro';
  /** ms na tela; 0 = até fechar. Padrão: 6000 (erros ficam até fechar). */
  duracao?: number;
}

const ContextoToast = createContext<((t: Toast) => void) | null>(null);

/** `const toast = useToast(); toast({ titulo: 'Salvo', variante: 'sucesso' })`. */
export function useToast(): (t: Toast) => void {
  const toast = useContext(ContextoToast);
  if (!toast) throw new Error('useToast exige <ToastProvider>.');
  return toast;
}

const CORES = {
  info: 'border-slate-300 bg-white text-slate-900',
  sucesso: 'border-green-400 bg-green-50 text-green-950',
  erro: 'border-red-400 bg-red-50 text-red-950',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<Array<Toast & { id: number }>>([]);
  const proximo = useRef(0);
  const fechar = useCallback((id: number) => setItens((l) => l.filter((t) => t.id !== id)), []);
  const toast = useCallback(
    (t: Toast) => {
      const id = ++proximo.current;
      setItens((l) => [...l, { ...t, id }]);
      const duracao = t.duracao ?? (t.variante === 'erro' ? 0 : 6000);
      if (duracao > 0) setTimeout(() => fechar(id), duracao);
    },
    [fechar],
  );

  return (
    <ContextoToast.Provider value={toast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col items-end gap-2">
        {itens.map((t) => (
          <div
            key={t.id}
            data-testid="toast"
            className={cn('pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md border p-3 text-sm shadow-lg', CORES[t.variante ?? 'info'])}
          >
            <div className="flex-1">
              <p className="font-semibold">{t.titulo}</p>
              {t.descricao && <div>{t.descricao}</div>}
            </div>
            <button type="button" aria-label="Fechar aviso" onClick={() => fechar(t.id)}>
              <X aria-hidden className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ContextoToast.Provider>
  );
}
