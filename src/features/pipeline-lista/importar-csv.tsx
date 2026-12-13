'use client';

import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { ImportarResposta } from '@/contracts/api';
import { api, mensagemDeErro } from '@/lib/api-client';

const ERROS_NA_TELA = 10;

/** "6 criadas, 1 erro (linha 5: motivo)". */
export function resumirImportacao({ criadas, erros }: ImportarResposta): string {
  const base = `${criadas} ${criadas === 1 ? 'criada' : 'criadas'}, ${erros.length} ${erros.length === 1 ? 'erro' : 'erros'}`;
  if (erros.length === 0) return base;
  const detalhes = erros.slice(0, ERROS_NA_TELA).map((e) => `linha ${e.linha}: ${e.motivo}`);
  if (erros.length > ERROS_NA_TELA) detalhes.push(`e mais ${erros.length - ERROS_NA_TELA}`);
  return `${base} (${detalhes.join('; ')})`;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportado: (resumo: string) => void;
}

export function ImportarCsv({ open, onOpenChange, onImportado }: Props) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const mudar = (aberto: boolean) => {
    setErro(null);
    onOpenChange(aberto);
  };

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const arquivo = new FormData(e.currentTarget).get('arquivo');
    if (!(arquivo instanceof File) || !arquivo.name) return setErro('Escolha um arquivo CSV.');
    setErro(null);
    setEnviando(true);
    try {
      onImportado(resumirImportacao(await api.csv.importar(arquivo)));
      onOpenChange(false);
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={mudar}
      title="Importar CSV"
      description="Use o mesmo formato do arquivo exportado. As oportunidades importadas ficam em seu nome."
    >
      <form className="flex flex-col gap-4" onSubmit={enviar}>
        <Field id="arquivo-csv" label="Arquivo CSV">
          <Input name="arquivo" type="file" accept=".csv,text/csv" className="py-2" />
        </Field>
        {erro && <Alert variant="erro">{erro}</Alert>}
        <DialogFooter>
          <Button variant="outline" onClick={() => mudar(false)}>
            Cancelar
          </Button>
          <Button type="submit" carregando={enviando}>
            Importar
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
