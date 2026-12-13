import type { ReactNode } from 'react';
import { mensagemDeErro } from '@/lib/api-client';
import { Button } from './button';
import { Spinner } from './spinner';

export function LoadingState({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div role="status" data-testid="carregando" className="flex items-center justify-center gap-2 p-8 text-sm text-slate-600">
      <Spinner rotulo="" />
      {texto}
    </div>
  );
}

export function EmptyState({ titulo, descricao, acao }: { titulo: string; descricao?: ReactNode; acao?: ReactNode }) {
  return (
    <div data-testid="vazio" className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-slate-300 p-8 text-center">
      <p className="font-semibold text-slate-900">{titulo}</p>
      {descricao && <p className="text-sm text-slate-600">{descricao}</p>}
      {acao}
    </div>
  );
}

/** Passe o erro capturado em `erro`; `onTentarNovamente` mostra o botão. */
export function ErrorState({ erro, onTentarNovamente }: { erro: unknown; onTentarNovamente?: () => void }) {
  return (
    <div role="alert" data-testid="erro" className="flex flex-col items-center gap-3 rounded-lg border border-red-300 bg-red-50 p-8 text-center">
      <p className="text-sm text-red-950">{mensagemDeErro(erro)}</p>
      {onTentarNovamente && (
        <Button variant="outline" size="sm" onClick={onTentarNovamente}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
