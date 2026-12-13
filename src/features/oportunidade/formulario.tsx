'use client';

import { useState, type FormEvent } from 'react';
import type { OportunidadeDTO } from '@/contracts/api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/input-moeda';
import { Select } from '@/components/ui/select';
import { FASES, type Fase } from '@/domain/fases';
import { api, mensagemDeErro } from '@/lib/api-client';
import { dataDeIso, mesCorrente, ROTULO_ORIGEM } from '@/lib/formatos';
import { errosDaApi, isoDaProximaAcao, type Erros } from './comum';
import { SeletorEmpresa, type EmpresaEscolhida } from './seletor-empresa';

interface Props {
  /** Presente = edição; a fase não muda por aqui. */
  oportunidade?: OportunidadeDTO;
  onSalvo: (oportunidade: OportunidadeDTO) => void;
  onCancelar: () => void;
}

export function FormularioOportunidade({ oportunidade: o, onSalvo, onCancelar }: Props) {
  const [titulo, setTitulo] = useState(o?.titulo ?? '');
  const [empresa, setEmpresa] = useState<EmpresaEscolhida | null>(o ? { id: o.empresaId, nome: o.empresaNome } : null);
  const [valor, setValor] = useState<number | null>(o?.valorCentavos ?? null);
  const [fase, setFase] = useState<Fase>(o?.fase ?? 'PROSPECCAO');
  const [mes, setMes] = useState(o?.mesExpectativa ?? mesCorrente());
  const [origem, setOrigem] = useState<OportunidadeDTO['origem']>(o?.origem ?? 'OUTBOUND');
  const [indicadaPor, setIndicadaPor] = useState<EmpresaEscolhida | null>(
    o?.indicadaPorEmpresaId ? { id: o.indicadaPorEmpresaId, nome: o.indicadaPorEmpresaNome ?? '' } : null,
  );
  const diaOriginal = dataDeIso(o?.proximaAcaoEm ?? null);
  const [acao, setAcao] = useState(o?.proximaAcao ?? '');
  const [dia, setDia] = useState(diaOriginal);
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState<string>();
  const [salvando, setSalvando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const novos: Erros = {};
    if (!titulo.trim()) novos.titulo = 'Informe o título';
    if (!empresa) novos.empresaId = 'Escolha uma empresa da lista ou crie uma nova';
    if (valor === null) novos.valorCentavos = 'Informe o valor, por exemplo 50.000,00';
    if (!mes) novos.mesExpectativa = 'Informe o mês previsto';
    setErros(novos);
    setFalha(undefined);
    if (Object.keys(novos).length || !empresa || valor === null) return;

    const dados = {
      titulo: titulo.trim(),
      empresaId: empresa.id,
      valorCentavos: valor,
      mesExpectativa: mes,
      origem,
      indicadaPorEmpresaId: indicadaPor?.id ?? null,
      proximaAcao: acao.trim() || null,
    };
    const proximaAcaoEm = dia ? isoDaProximaAcao(dia) : null;
    setSalvando(true);
    try {
      onSalvo(
        o
          ? // Data intocada não é reenviada, para não trocar o horário que já estava gravado.
            await api.oportunidades.editar(o.id, { ...dados, ...(dia !== diaOriginal && { proximaAcaoEm }) })
          : await api.oportunidades.criar({ ...dados, fase, proximaAcaoEm }),
      );
    } catch (erro) {
      setErros(errosDaApi(erro));
      setFalha(mensagemDeErro(erro));
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate data-testid="form-oportunidade" className="grid gap-4 sm:grid-cols-2">
      <Field id="op-titulo" label="Título" erro={erros.titulo} className="sm:col-span-2">
        <Input value={titulo} maxLength={200} onChange={(e) => setTitulo(e.target.value)} data-autofocus />
      </Field>
      <Field id="op-empresa" label="Empresa" erro={erros.empresaId} className="sm:col-span-2">
        <SeletorEmpresa value={empresa} onValueChange={setEmpresa} />
      </Field>
      <Field id="op-valor" label="Valor" erro={erros.valorCentavos}>
        <InputMoeda value={valor} onValueChange={setValor} />
      </Field>
      <Field id="op-mes" label="Mês previsto de fechamento" erro={erros.mesExpectativa}>
        <Input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
      </Field>
      {!o && (
        <Field id="op-fase" label="Fase" erro={erros.fase}>
          <Select value={fase} onChange={(e) => setFase(e.target.value as Fase)}>
            {FASES.map((f) => (
              <option key={f.fase} value={f.fase}>
                {f.rotulo} ({f.probabilidade}%)
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field id="op-origem" label="Origem" erro={erros.origem}>
        <Select value={origem} onChange={(e) => setOrigem(e.target.value as OportunidadeDTO['origem'])}>
          {Object.entries(ROTULO_ORIGEM).map(([chave, rotulo]) => (
            <option key={chave} value={chave}>
              {rotulo}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="op-indicada" label="Indicada por (opcional)" erro={erros.indicadaPorEmpresaId} className="sm:col-span-2">
        <SeletorEmpresa value={indicadaPor} onValueChange={setIndicadaPor} />
      </Field>
      <Field id="op-acao" label="Próxima ação" erro={erros.proximaAcao}>
        <Input value={acao} maxLength={500} onChange={(e) => setAcao(e.target.value)} />
      </Field>
      <Field id="op-acao-em" label="Data da próxima ação" erro={erros.proximaAcaoEm}>
        <Input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
      </Field>
      {falha && (
        <Alert variant="erro" className="sm:col-span-2">
          {falha}
        </Alert>
      )}
      <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          {o ? 'Salvar alterações' : 'Criar oportunidade'}
        </Button>
      </div>
    </form>
  );
}
