'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { InputMoeda } from '@/components/ui/input-moeda';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import type { LinhaVendedorDTO } from '@/contracts/api';
import { api, mensagemDeErro } from '@/lib/api-client';
import { formatMes } from '@/lib/formatos';

interface Props {
  mes: string;
  /** `null` = diálogo fechado. */
  vendedor: LinhaVendedorDTO | null;
  onFechar: () => void;
  onSalva: () => Promise<void>;
}

export function MetaDialogo({ mes, vendedor, onFechar, onSalva }: Props) {
  return (
    <Dialog
      open={vendedor !== null}
      onOpenChange={(aberto) => !aberto && onFechar()}
      title={vendedor ? `Meta de ${vendedor.nome}` : 'Meta'}
      description={`Valor a vender em ${formatMes(mes)}.`}
      data-testid="dialogo-meta"
    >
      {vendedor && <Formulario mes={mes} vendedor={vendedor} onFechar={onFechar} onSalva={onSalva} />}
    </Dialog>
  );
}

function Formulario({ mes, vendedor, onFechar, onSalva }: Props & { vendedor: LinhaVendedorDTO }) {
  const toast = useToast();
  const [valor, setValor] = useState(vendedor.forecast.metaCentavos);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (valor === null) return setErro('Informe um valor válido, como 50.000,00.');
    setErro(null);
    setSalvando(true);
    try {
      await api.metas.definir(mes, { userId: vendedor.userId, valorCentavos: valor });
      await onSalva();
      toast({ titulo: `Meta de ${vendedor.nome} salva`, variante: 'sucesso' });
      onFechar();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Label htmlFor="valor-meta">Meta do mês</Label>
        <InputMoeda
          id="valor-meta"
          data-testid="valor-meta"
          data-autofocus
          value={valor}
          onValueChange={setValor}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? 'erro-meta' : undefined}
        />
        {erro && (
          <p id="erro-meta" role="alert" className="text-sm text-red-700">
            {erro}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          Salvar meta
        </Button>
      </DialogFooter>
    </form>
  );
}
