'use client';

import { useState, type FormEvent } from 'react';
import type { AtividadeDTO } from '@/contracts/api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { api, mensagemDeErro } from '@/lib/api-client';
import { ROTULO_ATIVIDADE } from '@/lib/formatos';
import { errosDaApi, isoDaProximaAcao, type Erros } from './comum';

/** Registro rápido; próxima ação em branco mantém a que já existe. */
export function FormAtividade({ oportunidadeId, onRegistrada }: { oportunidadeId: string; onRegistrada: () => Promise<void> }) {
  const [tipo, setTipo] = useState<AtividadeDTO['tipo']>('LIGACAO');
  const [descricao, setDescricao] = useState('');
  const [acao, setAcao] = useState('');
  const [dia, setDia] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState<string>();
  const [salvando, setSalvando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const novos: Erros = {};
    if (!descricao.trim()) novos.descricao = 'Descreva o que aconteceu';
    if (acao.trim() && !dia) novos.proximaAcaoEm = 'Informe a data da próxima ação';
    setErros(novos);
    setFalha(undefined);
    if (Object.keys(novos).length) return;

    setSalvando(true);
    try {
      await api.oportunidades.registrarAtividade(oportunidadeId, {
        tipo,
        descricao: descricao.trim(),
        em: new Date().toISOString(),
        ...(acao.trim() && { proximaAcao: acao.trim() }),
        ...(dia && { proximaAcaoEm: isoDaProximaAcao(dia) }),
      });
      setDescricao('');
      setAcao('');
      setDia('');
      await onRegistrada();
    } catch (erro) {
      setErros(errosDaApi(erro));
      setFalha(mensagemDeErro(erro));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate data-testid="form-atividade" className="grid gap-3 sm:grid-cols-2">
      <Field id="at-tipo" label="Tipo" erro={erros.tipo}>
        <Select value={tipo} onChange={(e) => setTipo(e.target.value as AtividadeDTO['tipo'])}>
          {Object.entries(ROTULO_ATIVIDADE).map(([chave, rotulo]) => (
            <option key={chave} value={chave}>
              {rotulo}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="at-descricao" label="O que aconteceu" erro={erros.descricao} className="sm:col-span-2">
        <Textarea value={descricao} maxLength={2000} onChange={(e) => setDescricao(e.target.value)} />
      </Field>
      <Field id="at-acao" label="Próxima ação" erro={erros.proximaAcao}>
        <Input value={acao} maxLength={500} onChange={(e) => setAcao(e.target.value)} />
      </Field>
      <Field id="at-acao-em" label="Data da próxima ação" erro={erros.proximaAcaoEm}>
        <Input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
      </Field>
      {falha && (
        <Alert variant="erro" className="sm:col-span-2">
          {falha}
        </Alert>
      )}
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" carregando={salvando}>
          Registrar atividade
        </Button>
      </div>
    </form>
  );
}
