'use client';

import { useState, type FormEvent } from 'react';
import type { OportunidadeDTO } from '@/contracts/api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/input-moeda';
import { Select } from '@/components/ui/select';
import { api, mensagemDeErro } from '@/lib/api-client';
import { isoDeData, ROTULO_MOTIVO_PERDA, rotuloFase } from '@/lib/formatos';
import { errosDaApi, hoje, type Erros } from './comum';

interface Props {
  open: boolean;
  oportunidade: OportunidadeDTO;
  onFechar: () => void;
  onFeito: () => void;
}

type Motivo = keyof typeof ROTULO_MOTIVO_PERDA;

export function DialogoGanhar({ open, onFechar, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={onFechar} title="Marcar como ganha" data-testid="dialogo-ganhar">
      <FormGanhar onFechar={onFechar} {...props} />
    </Dialog>
  );
}

function FormGanhar({ oportunidade: o, onFechar, onFeito }: Omit<Props, 'open'>) {
  const [valor, setValor] = useState<number | null>(o.valorCentavos);
  const [dia, setDia] = useState(hoje);
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState<string>();
  const [salvando, setSalvando] = useState(false);
  const cedo = o.fase !== 'FECHAMENTO';

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (valor === null) return setErros({ valorFechadoCentavos: 'Informe o valor fechado' });
    setSalvando(true);
    setErros({});
    setFalha(undefined);
    try {
      // Sem `fechadaEm`, o servidor grava o momento atual (RN-04).
      await api.oportunidades.ganhar(o.id, {
        valorFechadoCentavos: valor,
        ...(dia && dia !== hoje() && { fechadaEm: isoDeData(dia) }),
      });
      onFeito();
    } catch (erro) {
      setErros(errosDaApi(erro));
      setFalha(mensagemDeErro(erro));
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {cedo && (
        <Alert variant="aviso" titulo="Ganhar antes do Fechamento?">
          A oportunidade ainda está em {rotuloFase(o.fase)}. Confirme apenas se a venda já foi fechada.
        </Alert>
      )}
      <Field id="ganho-valor" label="Valor fechado" erro={erros.valorFechadoCentavos}>
        <InputMoeda value={valor} onValueChange={setValor} />
      </Field>
      <Field id="ganho-data" label="Data do fechamento" erro={erros.fechadaEm}>
        <Input type="date" value={dia} max={hoje()} onChange={(e) => setDia(e.target.value)} />
      </Field>
      {falha && <Alert variant="erro">{falha}</Alert>}
      <DialogFooter>
        <Button variant="outline" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          Confirmar ganho
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DialogoPerder({ open, onFechar, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={onFechar} title="Marcar como perdida" data-testid="dialogo-perder">
      <FormPerder onFechar={onFechar} {...props} />
    </Dialog>
  );
}

function FormPerder({ oportunidade: o, onFechar, onFeito }: Omit<Props, 'open'>) {
  const [motivo, setMotivo] = useState<Motivo | ''>('');
  const [detalhe, setDetalhe] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState<string>();
  const [salvando, setSalvando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setFalha(undefined);
    if (!motivo) return setErros({ motivoPerda: 'Escolha o motivo da perda' });
    if (motivo === 'OUTRO' && !detalhe.trim()) return setErros({ detalhePerda: 'Descreva o motivo da perda' });
    setErros({});
    setSalvando(true);
    try {
      await api.oportunidades.perder(o.id, { motivoPerda: motivo, detalhePerda: detalhe.trim() || undefined });
      onFeito();
    } catch (erro) {
      setErros(errosDaApi(erro));
      setFalha(mensagemDeErro(erro));
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Field id="perda-motivo" label="Motivo da perda" erro={erros.motivoPerda}>
        <Select value={motivo} onChange={(e) => setMotivo(e.target.value as Motivo | '')} data-autofocus>
          <option value="">Escolha…</option>
          {Object.entries(ROTULO_MOTIVO_PERDA).map(([chave, rotulo]) => (
            <option key={chave} value={chave}>
              {rotulo}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        id="perda-detalhe"
        label={motivo === 'OUTRO' ? 'Detalhe (obrigatório)' : 'Detalhe (opcional)'}
        erro={erros.detalhePerda}
      >
        <Textarea value={detalhe} maxLength={1000} onChange={(e) => setDetalhe(e.target.value)} />
      </Field>
      {falha && <Alert variant="erro">{falha}</Alert>}
      <DialogFooter>
        <Button variant="outline" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" variant="destructive" carregando={salvando}>
          Confirmar perda
        </Button>
      </DialogFooter>
    </form>
  );
}
