'use client';

import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { EmpresaDTO } from '@/contracts/api';
import { api } from '@/lib/api-client';
import { errosPorCampo, mensagemDeEscrita, opcional } from './erros';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sem ela, o formulário cria. */
  empresa?: EmpresaDTO;
  onSalvo: (empresa: EmpresaDTO) => void | Promise<void>;
}

export function DialogoEmpresa({ open, onOpenChange, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={props.empresa ? 'Editar empresa' : 'Nova empresa'}>
      <Formulario {...props} onCancelar={() => onOpenChange(false)} />
    </Dialog>
  );
}

function Formulario({ empresa, onSalvo, onCancelar }: Pick<Props, 'empresa' | 'onSalvo'> & { onCancelar: () => void }) {
  const [nome, setNome] = useState(empresa?.nome ?? '');
  const [segmento, setSegmento] = useState(empresa?.segmento ?? '');
  const [site, setSite] = useState(empresa?.site ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const campos = errosPorCampo(erro);
  const semNome = erro !== null && !nome.trim();

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return setErro(new Error('nome'));
    setSalvando(true);
    setErro(null);
    const dados = { nome: nome.trim(), segmento: opcional(segmento), site: opcional(site) };
    try {
      await onSalvo(empresa ? await api.empresas.editar(empresa.id, dados) : await api.empresas.criar(dados));
    } catch (falha) {
      setErro(falha);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-3">
      {erro !== null && !semNome && Object.keys(campos).length === 0 && (
        <Alert variant="erro">{mensagemDeEscrita(erro)}</Alert>
      )}
      <Field id="empresa-nome" label="Nome" erro={semNome ? 'Informe o nome da empresa.' : campos.nome}>
        <Input required maxLength={200} data-autofocus value={nome} onChange={(e) => setNome(e.target.value)} />
      </Field>
      <Field id="empresa-segmento" label="Segmento (opcional)" erro={campos.segmento}>
        <Input maxLength={100} value={segmento} onChange={(e) => setSegmento(e.target.value)} />
      </Field>
      <Field id="empresa-site" label="Site (opcional)" erro={campos.site}>
        <Input inputMode="url" maxLength={300} value={site} onChange={(e) => setSite(e.target.value)} />
      </Field>
      <DialogFooter>
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}
